<#
.SYNOPSIS
  Validation + benchmark orchestrator for problems/the-missing-number (AGENTS.md Phases 3-5).

.DESCRIPTION
  Builds each candidate image (pinned per-solution Dockerfiles), then runs every test in
  tests/index.json inside a restricted container:
    --network none, --memory 256m (+swap), --cpus 1, --pids-limit 128, --read-only,
    --tmpfs /tmp, --cap-drop ALL, --security-opt no-new-privileges, non-root user,
    in-image wall-clock kill via coreutils timeout (10 s).
  Benchmarks (only if correctness passes) use GNU time -v inside the container for
  wall-clock time and MaxRSS. Results: reports/<candidate>-results.json,
  reports/benchmark-raw.json, failures preserved under artifacts/.

.EXAMPLE
  pwsh tests/tools/run_validation.ps1                       # both candidates
  pwsh tests/tools/run_validation.ps1 -Candidates solution1 -SkipBuild
#>
param(
    [string[]]$Candidates = @("solution1", "solution2"),
    [switch]$SkipBuild
)
$ErrorActionPreference = "Stop"

$ProblemDir = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Artifacts  = Join-Path $ProblemDir "artifacts"
$Reports    = Join-Path $ProblemDir "reports"
$Index      = Get-Content -Raw (Join-Path $ProblemDir "tests\index.json") | ConvertFrom-Json
New-Item -ItemType Directory -Force -Path $Artifacts, $Reports | Out-Null

$imageMap = @{ solution1 = "iex-tmn-solution1"; solution2 = "iex-tmn-solution2" }

# Extra stdin file for tests whose .in exceeds Windows pipe comfort (large files are
# still redirected from disk, never piped, so content stays byte-exact).
function Get-RunFlags {
    return "--rm -i --network none --memory 256m --memory-swap 256m --cpus 1 --pids-limit 128 " +
           "--read-only --tmpfs /tmp:rw,size=64m --cap-drop ALL --security-opt no-new-privileges " +
           "--user 65534:65534"
}

if (-not $SkipBuild) {
    foreach ($c in $Candidates) {
        Write-Host "== building $c image ($($imageMap[$c])) =="
        $log = Join-Path $Artifacts "build-$c.log"
        $cPath = (Join-Path $ProblemDir $c) -replace "\\", "/"
        # cmd /c redirection keeps docker's stderr progress out of PS "stop" semantics
        cmd /c "docker build -t $($imageMap[$c]) `"$cPath`" > `"$log`" 2>&1"
        if ($LASTEXITCODE -ne 0) { throw "docker build failed for $c (see $log)" }
    }
}

$allBench = @()
foreach ($c in $Candidates) {
    $image  = $imageMap[$c]
    $flags  = Get-RunFlags
    $results = @()
    $failDir = Join-Path $Artifacts "$c-failures"
    Write-Host "== validating $c ($image) against $($Index.tests.Count) tests =="
    $sw = [System.Diagnostics.Stopwatch]::StartNew()

    foreach ($t in $Index.tests) {
        $inPath  = Join-Path $ProblemDir ("tests\" + ($t.input -replace "/", "\"))
        $expPath = Join-Path $ProblemDir ("tests\" + ($t.expected -replace "/", "\"))
        $gotFile = [System.IO.Path]::GetTempFileName()
        $errFile = [System.IO.Path]::GetTempFileName()
        $cmd = "docker run $flags --entrypoint /usr/bin/timeout $image 10 /app/solve " +
               "< `"$inPath`" > `"$gotFile`" 2> `"$errFile`""
        $t0 = [System.Diagnostics.Stopwatch]::StartNew()
        cmd /c $cmd | Out-Null
        $code = $LASTEXITCODE
        $t0.Stop()

        $expected = ((Get-Content -Raw $expPath) -replace "`r`n|`n", " ").Trim()
        $rawGot   = Get-Content -Raw $gotFile
        $got      = if ($null -eq $rawGot) { "" } else { $rawGot.Trim() }
        $status   = if ($code -eq 0 -and $got -eq $expected) { "PASS" }
                    elseif ($code -eq 124 -or $code -eq 137) { "FAIL_TIMEOUT_OR_OOM" }
                    else { "FAIL" }

        $results += [pscustomobject]@{
            test = $t.name; n = $t.n; missing = $t.missing
            expected_source = $t.expected_source
            exit_code = $code; status = $status
            wall_ms = [int]$t0.ElapsedMilliseconds
        }
        if ($status -ne "PASS") {
            New-Item -ItemType Directory -Force -Path $failDir | Out-Null
            $safeName = ($t.name -replace "/", "_")
            Copy-Item $inPath (Join-Path $failDir "$safeName.in") -Force
            Copy-Item $gotFile (Join-Path $failDir "$safeName.got") -Force
            Copy-Item $errFile (Join-Path $failDir "$safeName.err") -Force
            Write-Host "  FAIL $($t.name) exit=$code got='$got' expected='$expected'"
        }
        Remove-Item $gotFile, $errFile -Force
    }
    $sw.Stop()

    $pass = @($results | Where-Object status -eq "PASS").Count
    $summary = [pscustomobject]@{
        candidate = $c; image = $image
        passed = $pass; total = $results.Count
        wall_clock_seconds_total = [int]$sw.Elapsed.TotalSeconds
        statuses = ($results | Group-Object status | ForEach-Object { "$($_.Name):$($_.Count)" }) -join ", "
    }
    $results | ConvertTo-Json -Depth 4 |
        Set-Content (Join-Path $Reports "$c-results.json")
    $summary | ConvertTo-Json -Depth 4 |
        Set-Content (Join-Path $Reports "$c-summary.json")
    Write-Host "== $c : $pass/$($results.Count) PASS =="

    # ------------------------------------------------------------ benchmark
    if ($pass -eq $results.Count) {
        Write-Host "== benchmarking $c (GNU time -v, /usr/bin/time) =="
        foreach ($tn in @("adversarial/large_missing_first", "generated/large_shuffled",
                          "adversarial/overflow_boundary_2_31", "edge_cases/medium_missing_middle")) {
            $t  = $Index.tests | Where-Object name -eq $tn
            $inPath = Join-Path $ProblemDir ("tests\" + ($t.input -replace "/", "\"))
            $errFile = [System.IO.Path]::GetTempFileName()
            $gotFile = [System.IO.Path]::GetTempFileName()
            $cmd = "docker run $flags --entrypoint /usr/bin/time $image " +
                   "-v /usr/bin/timeout 10 /app/solve < `"$inPath`" > `"$gotFile`" 2> `"$errFile`""
            cmd /c $cmd | Out-Null
            $code = $LASTEXITCODE
            $timeOut = Get-Content -Raw $errFile
            if ($null -eq $timeOut) { $timeOut = "" }
            $wall = if ($timeOut -match "Elapsed \(wall clock\) time[^\r\n]*?: (.+)") { $matches[1].Trim() } else { "UNKNOWN" }
            $rss  = if ($timeOut -match "Maximum resident set size \(kbytes\): (\d+)") { [int]$matches[1] } else { -1 }
            $expected = ((Get-Content -Raw (Join-Path $ProblemDir ("tests\" + ($t.expected -replace "/", "\"))))).Trim()
            $rawGot   = Get-Content -Raw $gotFile
            $got      = if ($null -eq $rawGot) { "" } else { $rawGot.Trim() }
            $allBench += [pscustomobject]@{
                candidate = $c; test = $tn; n = $t.n
                exit_code = $code; output_correct = ($got -eq $expected)
                elapsed_wall = $wall; max_rss_kb = $rss
            }
            Remove-Item $errFile, $gotFile -Force
        }
    }
    else { Write-Host "== $c benchmark SKIPPED (correctness failures present) ==" }
}

if ($allBench.Count -gt 0) {
    $allBench | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $Reports "benchmark-raw.json")
    $allBench | Format-Table -AutoSize | Out-String | Write-Host
}
Write-Host "DONE"
