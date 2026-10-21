# Benchmark report (2026-10-20)

## Environment (applies to every number below)

- Host: Windows 11, Docker Desktop 29.7.2, linux/amd64 VM
- Container limits per run: `--cpus 1 --memory 256m --memory-swap 256m --pids-limit 128 --network none`
- Measurement: GNU `time -v` inside the container (`/usr/bin/time` from Debian `time` package)
- Input delivery: file redirect through the Docker client's Windows stdin pipe.
  Measured pipeline throughput ≈ 24 MB/s (candidates saw only 10 % / 35 % CPU utilization),
  so **wall-clock times are I/O-pipeline-bound; user/sys CPU is the meaningful
  candidate-cost figure. A native judge reading from disk will have much lower wall times.**
- Raw data: `reports/benchmark-raw.json` (solution2 v2 run), `artifacts/validation-run.log`
  (solution1 run), `artifacts/bench-fulltime-solution1.txt`, `artifacts/bench-fulltime-solution2-v2.txt`.

## Results — max size (n = 10⁷, ~78 MB input)

| candidate | input | wall | user CPU | sys CPU | total CPU | MaxRSS |
| --- | --- | --- | --- | --- | --- | --- |
| solution1 (cpp, sum) | large_shuffled | 3.27 s | 0.19 s | 0.14 s | **0.33 s** | 2.5 MB |
| solution1 (cpp, sum) | large_missing_first | 3.04 s | — | — | — | 2.4 MB |
| solution2 v2 (go, marking) | large_shuffled | 3.39 s | 0.28 s | 0.40 s | **0.68 s** | 85.7 MB |
| solution2 v2 (go, marking) | large_missing_first | 3.69 s | — | — | — | 85.6 MB |

## Results — smaller sizes

| candidate | input | n | wall | MaxRSS |
| --- | --- | --- | --- | --- |
| solution1 | overflow_boundary_2_31 | 65 536 | <0.05 s | 1.8 MB |
| solution1 | medium_missing_middle | 10⁶ | 0.23 s | 2.5 MB |
| solution2 v2 | overflow_boundary_2_31 | 65 536 | 0.01 s | 2.3 MB |
| solution2 v2 | medium_missing_middle | 10⁶ | 0.45 s | 8.6 MB |

## Interpretation

- Both candidates fit the 1 s / 256 MB limits on CPU and memory grounds; measured CPU at
  max size is 0.33 s (solution1) and 0.68 s (solution2 v2).
- solution1 is ~2× cheaper in CPU and ~35× cheaper in peak memory; solution2 v2 keeps
  adequate margin in both. These are single-run measurements on one VM — per AGENTS.md,
  solutions are not ranked on this noise-level difference alone; the readiness comparison
  is in `reports/final-report.md`.
- Local measurements do not predict official judge behavior exactly (different CPU, storage,
  and language runtime environment).
