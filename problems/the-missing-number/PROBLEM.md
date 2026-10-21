# Problem: `The Missing Number` — The Missing Number

> Created 2026-10-20T15:04:51Z by problem-builder.html.
> Pipeline status: SPECIFIED → … → READY_FOR_SUBMISSION (2026-10-20, local gate; judge result UNKNOWN). Intake completed 2026-10-20, answers below.

## Extracted facts

| fact | value | provenance |
|---|---|---|
| Title | The Missing Number | STATEMENT_EXPLICIT |
| Description length | 221 chars — see STATEMENT.md | STATEMENT_EXPLICIT |
| Examples | 2 (inputs/outputs in STATEMENT.md §6) | STATEMENT_EXPLICIT |
| Assets | 0 | STATEMENT_EXPLICIT |
| Time limit | 1 s | STATEMENT_EXPLICIT |
| Memory limit | 256 MB | STATEMENT_EXPLICIT |
| Numeric constraints | in STATEMENT.md §5 | STATEMENT_EXPLICIT |
| Multi-test format | [[unknown]] | UNKNOWN |
| Output matching rules | [[assumed exact match — confirm]] | UNKNOWN |
| Source / contest | [[none given]] | UNKNOWN |
| Requested solutions (N) | 2 | USER_CONFIRMED |
| Languages | cpp, go | USER_CONFIRMED |
| Judge-restricted language | no | USER_CONFIRMED |
| Distinct algorithms | required | USER_CONFIRMED |
| Language diversity | preferred | USER_CONFIRMED |
| Solution goal | recommend (agent picks) | USER_CONFIRMED |

## Intake answers (2026-10-20, one compact interaction per docs/INTAKE.md)

| item | answer | provenance |
|---|---|---|
| Solution count (Q1) | 2 | USER_CONFIRMED |
| Languages (Q2) | cpp (solution1), go (solution2); no judge language restriction | USER_CONFIRMED |
| Time limit (Q3) | 1 s | STATEMENT_EXPLICIT |
| Memory limit (Q4) | 256 MB | STATEMENT_EXPLICIT |
| Compiler/runtime (Q5) | Not stated in statement → pinned repo defaults: g++ -std=c++17 (gcc:13.2.0 image), Go 1.22 (golang:1.22.4-alpine3.19 image) | USER_CONFIRMED (defaults) |
| Input scale (Q6) | No extra limits; single test case, n ≤ 10^7, no sum-of-N guarantee needed | STATEMENT_EXPLICIT |
| Output rules (Q7) | Print exactly one integer (the missing number); checker compares token-exact, trailing whitespace tolerated; no floats, no multiple valid outputs | USER_CONFIRMED |
| Solution goal (Q8) | recommend — agent picks; will prioritize provably correct + comfortably within limits | USER_CONFIRMED |
| Assets/oracles (Q9) | None supplied; agent builds an independent reference oracle (Python set-difference) + construction-based expected values for large tests | USER_CONFIRMED |
| Execution environment (Q10) | Unknown judge environment → portable pinned Docker containers (linux/amd64), state uncertainty in reports | USER_CONFIRMED (defaults) |
| Budgets (Q11) | config.yaml defaults: 2 proposals/slot, 6 repair rounds/candidate, 3 retries, 30 model calls, 20 min wall clock, ≤1000 generated tests, 10 s stress | USER_CONFIRMED (defaults) |
| Special constraints (Q12) | **Single test case per run** — first line is n, second line the n−1 numbers (no T) | USER_CONFIRMED |

## Next steps (mandated by AGENTS.md)

1. ~~Intake~~ — completed 2026-10-20 (answers above).
2. Phase 1: independent algorithm proposals (budget: 2/slot), reviewer challenge, pick candidates → `reports/phase1-design.md`.
3. Phase 2: create `solution1/` (cpp) .. `solution2/` (go) with SOLUTION.md, manifest.json, Dockerfile + problem-level Dockerfile.
4. Phases 3-7: build/run in restricted Docker, validate (samples/edge/adversarial/random/differential/stress), benchmark, iterate within budget, final gate → `reports/`.

Reminder: `STATEMENT.md` is immutable; local PASS ≠ official acceptance; never adjust expected outputs to make a candidate pass.