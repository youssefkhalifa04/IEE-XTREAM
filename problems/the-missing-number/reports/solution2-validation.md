# solution2 — Validation report (2026-10-20)

## Verdict: `READY_FOR_SUBMISSION` (local evidence only; official judge result UNKNOWN)

## Candidate identity

- source: `solution2/main.go` v2, SHA-256 `68fa4eb4f65d9713bb28da54c57f5915a2d3752f42889de8052a73eceb3ed86e`
- v1 (also fully validated, 62/62 PASS) preserved at `artifacts/solution2-v1-main.go`
  (SHA-256 `1ec52956eb47939cd28cea861ae64e144e476c0ac846d315220f3015607143ec`)
- image: `iex-tmn-solution2` (Docker `golang:1.22.4-alpine3.19` builder, `CGO_ENABLED=0`, → `debian:bookworm-slim` runtime)
- algorithm: direct marking table over [1, n]; O(n) time, O(n) auxiliary (9.5 MiB table)

## Version history (Phase 6 iteration, 1 repair round used of 6)

| version | change | reason |
| --- | --- | --- |
| v1 | per-byte closure tokenizer | first implementation; correct but 0.98 s user CPU at n=10⁷ (too near the 1 s limit) |
| v2 | single pre-sized stdin buffer + direct slice indexing | performance revision only — v1 was correct (62/62); v2 reduces parse CPU ~3.5×. Memory trade: RSS 11 MB → 88 MB (full stdin resident), still 2.9× under the 256 MB limit |

## Compilation — PASS

`CGO_ENABLED=0 go build -trimpath -ldflags="-s -w"` clean, no warnings, static binary
(logs: `artifacts/build-solution2.log`, v2 rebuild in `artifacts/validation-run-solution2-v2.log`).

## Correctness — PASS (62/62, both v1 and v2)

Runner: `tests/tools/run_validation.ps1`, results: `reports/solution2-results.json` (v2).
Same restricted-container policy as solution1
(`--network none --memory 256m --cpus 1 --pids-limit 128 --read-only --cap-drop ALL
--security-opt no-new-privileges --user 65534:65534`, 10 s in-image SIGKILL timeout).

| group | tests | v1 | v2 |
|---|---|---|---|
| statement samples | 2 | PASS | PASS |
| edge cases (n=2 both variants, missing first/last, reversed n=10³, contiguous n=10⁶) | 6 | PASS | PASS |
| adversarial (n=65536 32-bit-overflow trap, n=10⁷ missing=1, n=10⁷ missing=n) | 3 | PASS | PASS |
| random small/medium vs Python set-diff oracle | 50 | PASS | PASS |
| max-size shuffled stress (n=10⁷, expected by construction) | 1 | PASS | PASS |

- **Differential testing: PASS** — 50 randomized tests against the independent Python
  set-difference oracle; large tests use construction-known expected values.
- **Regression:** the v1→v2 edit was validated by re-running the *complete* 62-test suite,
  not just targeted tests (AGENTS.md rule 18). No candidate bug was ever found; no regression
  cases exist. No expected output was ever adjusted.

## Performance — PASS (after v2 revision)

Environment: Docker Desktop 29.7.2 linux/amd64 VM, 1 CPU quota, 256 MB cap, GNU time -v.
Wall times are dominated by the Docker client's Windows stdin pipe (~24 MB/s), **not** by
candidate CPU — see user/sys columns.

| version | input | n | wall | user CPU | sys CPU | total CPU | MaxRSS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| v2 | generated/large_shuffled | 10⁷ | 3.39 s | 0.28 s | 0.40 s | **0.68 s** | 85.7 MB |
| v2 | adversarial/large_missing_first | 10⁷ | 3.69 s | — | — | — | 85.6 MB |
| v2 | edge_cases/medium_missing_middle | 10⁶ | 0.45 s | — | — | — | 8.6 MB |
| v1 (reference) | generated/large_shuffled | 10⁷ | 3.29 s | 0.98 s | 0.20 s | 1.18 s | 11.0 MB |

- v2 total CPU at max size: **0.68 s** → 1.5× headroom under 1 s; v1 was 1.18 s (at risk).
- Peak RSS 88 MB vs 256 MB limit (full ~80 MB stdin buffer + 9.5 MiB table + Go runtime).

## Risks and unresolved checks

- Official judge environment unknown; local PASS ≠ hidden-test acceptance.
- v2 trades memory (88 MB) for CPU margin — if a judge had a much smaller memory limit
  than the statement's 256 MB, fall back to v1 (preserved, validated).
- Statement says inputs are on "second line"; tokenizer accepts any whitespace — the more
  permissive interpretation, consistent with solution1.
- Go's slice-index parse is tight-loop bound; a pathological GC pause under load was not
  observed but cannot be ruled out on a shared judge host.
