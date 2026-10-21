# Final report — The Missing Number (2026-10-20)

Pipeline: RECEIVED → INTAKE_REQUIRED → SPECIFIED → ANALYZED → IMPLEMENTED → COMPILED →
TESTED → BENCHMARKED → **READY_FOR_SUBMISSION** (both candidates, local gate).

Official judge result: **UNKNOWN** — no submission was made; local validation never proves
hidden-test acceptance (AGENTS.md rule 17).

## Comparison

| field | solution1 | solution2 |
| --- | --- | --- |
| language / toolchain | C++17, gcc 13.2.0 (`gcc:13.2.0`, static libstdc++) | Go 1.22.4 (`golang:1.22.4-alpine3.19`, static binary) |
| source SHA-256 | `242e389b…2af04c` | `68fa4eb4…3ed86e` (v2; v1 `1ec52956…43ec` preserved) |
| algorithm | Gauss sum identity, streaming | direct marking table (pigeonhole) |
| time complexity | O(n) | O(n) |
| auxiliary space | O(1) (+1 MiB I/O buffer) | O(n) (9.5 MiB table; +~80 MB stdin buffer at max n) |
| measured CPU @ n=10⁷ | 0.33 s | 0.68 s |
| measured MaxRSS @ n=10⁷ | 2.5 MB | 88 MB |
| compile | PASS, no warnings | PASS, no warnings |
| samples (2) | PASS | PASS |
| edge cases (6) | PASS | PASS |
| adversarial (3, incl. 32-bit-overflow trap & two max-size) | PASS | PASS |
| differential vs Python oracle (50 randomized) | PASS | PASS |
| randomized + stress (11) | PASS | PASS |
| total | **62/62 PASS** | **62/62 PASS** (v1 also 62/62) |
| repair rounds used | 0 of 6 | 1 of 6 (performance revision, not a bug) |
| distinct-algorithm requirement | satisfied (algebraic identity) | satisfied (direct addressing; disjoint failure classes) |
| readiness | **READY_FOR_SUBMISSION** | **READY_FOR_SUBMISSION** |
| official judge result | UNKNOWN | UNKNOWN |

## Correctness oracle status

- Differential testing: **PASS** — independent Python set-difference oracle
  (`tests/tools/generate.py`), implementing the problem definition literally, shared logic
  with neither candidate; seed 20261020.
- Max-size tests (n > 10⁵) use **construction-based** expected values (the generator removes
  a chosen element from the full permutation), which is exact by construction.
- No expected output was ever modified to make a candidate pass.

## Evidence index

| artifact | content |
| --- | --- |
| `reports/solution1-validation.md` / `solution2-validation.md` | per-candidate evidence |
| `reports/solution1-results.json` / `solution2-results.json` | per-test results (v2 for solution2) |
| `reports/benchmark.md`, `benchmark-raw.json` | performance data + method |
| `reports/phase1-design.md` | proposals, reviewer challenges, selection |
| `artifacts/build-*.log` | image build logs |
| `artifacts/bench-fulltime-*.txt` | raw GNU time -v outputs |
| `artifacts/validation-run*.log` | validation console logs |
| `artifacts/solution2-v1-main.go` | preserved pre-revision source |

## Known risks / unresolved checks

1. Judge environment unknown — portable pinned containers were used; wall-clock benchmarks
   here are inflated by the Windows→Docker stdin pipe, CPU time is the transferable figure.
2. Input parsed as whitespace-separated tokens (statement literally says "second line");
   both candidates accept line-broken input too — the permissive interpretation.
3. Hidden tests may probe malformed input; both candidates fail loud (nonzero exit) rather
   than print garbage when tokens are missing, but statement guarantees make this unreachable.
4. Container images are version-pinned by tag, not digest (digest pinning not possible
   offline); `debian:bookworm-slim` runtime is a floating stable alias — documented in each
   Dockerfile.

## Recommendation

Submit **solution1** first (lowest CPU and memory margin risk), keep **solution2 v2** as the
independent second candidate; if a judge unexpectedly reports memory pressure, solution2 v1
is preserved and validated as a low-memory fallback.
