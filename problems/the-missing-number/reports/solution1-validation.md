# solution1 — Validation report (2026-10-20)

## Verdict: `READY_FOR_SUBMISSION` (local evidence only; official judge result UNKNOWN)

## Candidate identity

- source: `solution1/main.cpp`, SHA-256 `242e389b7490a1c4323e1435d51207eda2029f224dffb369c8001afe882af04c`
- image: `iex-tmn-solution1` (Docker `gcc:13.2.0` builder → `debian:bookworm-slim` runtime, static libstdc++/libgcc)
- algorithm: Gauss sum identity, 64-bit, streaming; O(n) time, O(1) auxiliary

## Compilation — PASS

`g++ -std=c++17 -O2 -Wall -Wextra -static-libgcc -static-libstdc++` completed with no warnings
(log: `artifacts/build-solution1.log`). One build failure was found and fixed before this pass:
the builder stage lacked `/out/` (`ld: cannot open output file`) — Dockerfile fix only, source
untouched, checksum unchanged.

## Correctness — PASS (62/62)

Runner: `tests/tools/run_validation.ps1`, results: `reports/solution1-results.json`.
Every test ran in a fresh restricted container
(`--network none --memory 256m --cpus 1 --pids-limit 128 --read-only --cap-drop ALL
--security-opt no-new-privileges --user 65534:65534`, 10 s in-image SIGKILL timeout).

| group | tests | result |
|---|---|---|
| statement samples | 2 | PASS |
| edge cases (n=2 both variants, missing first/last, reversed n=10³, contiguous n=10⁶) | 6 | PASS |
| adversarial (n=65536 32-bit-overflow trap, n=10⁷ missing=1, n=10⁷ missing=n) | 3 | PASS |
| random small (n ≤ 200) vs Python set-diff oracle | 40 | PASS |
| random medium (10³ ≤ n ≤ 10⁵) vs Python set-diff oracle | 10 | PASS |
| max-size shuffled stress (n=10⁷, expected by construction) | 1 | PASS |

- **Differential testing: PASS** — 50 randomized tests against an independently implemented
  Python set-difference oracle (literal problem definition, no shared logic with this candidate).
  Remaining large tests use construction-known expected values (generator removed a chosen element).
- **Regression:** no candidate bugs were discovered, so no regression cases exist yet.
- Failures encountered during development: none at candidate level (only the Dockerfile build
  issue above). No expected output was ever adjusted.

## Performance — PASS (estimate and measurement compatible with limits)

Environment: Docker Desktop 29.7.2 linux/amd64 VM, 1 CPU quota, 256 MB cap, GNU time -v.
Input is fed through the Docker client's Windows stdin pipe, which caps throughput at
~24 MB/s (10 % CPU utilization measured) — **wall time below is I/O-pipeline-bound, not
candidate-bound; a native judge reading from a file will differ.**

| input | n | wall | user CPU | sys CPU | MaxRSS |
|---|---|---|---|---|---|
| generated/large_shuffled (78 MB) | 10⁷ | 3.27 s | 0.19 s | 0.14 s | 2.5 MB |
| adversarial/large_missing_first | 10⁷ | 3.04 s | — | — | 2.4 MB |
| adversarial/overflow_boundary_2_31 | 65 536 | <0.05 s | — | — | 1.8 MB |
| edge_cases/medium_missing_middle | 10⁶ | 0.23 s | — | — | 2.5 MB |

- Total CPU at max size: **0.33 s** → 3× headroom under the 1 s limit even on slower hardware.
- Peak RSS 2.5 MB vs 256 MB limit.
- Overflow class verified adversarially (n=65536: total = 2 147 516 416 > 2³¹−1).

## Risks and unresolved checks

- Official judge environment unknown (portable containers were used); local PASS ≠ acceptance
  on hidden tests.
- Input is assumed whitespace-separated tokens across line breaks (statement says "second line";
  tokenizer accepts any whitespace, the more permissive interpretation).
- Sum-based reasoning is inherently overflow-exposed if constraints were misread; mitigated by
  all-64-bit arithmetic plus dedicated adversarial tests.
