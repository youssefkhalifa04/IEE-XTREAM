# `The Missing Number` — The Missing Number

```
Status vocabulary: NOT_RUN / PASS / FAIL / BLOCKED / UNKNOWN / NOT_READY / READY_FOR_SUBMISSION
Current status:  READY_FOR_SUBMISSION (2026-10-20) — solution1 (cpp) & solution2 (go) each 62/62 PASS
Next step:       submit to an authorized judge; evidence in reports/final-report.md (judge result: UNKNOWN)
```

## Folder contents

```
STATEMENT.md    faithful, immutable copy of the problem statement (+ examples, assets, limits)
PROBLEM.md      extracted facts with provenance + pending intake questions
config.yaml     languages, solution count, limits, budgets, testing/security flags
assets/         (empty)
tests/          samples/, edge_cases/, generated/, regressions/   (agent fills)
reports/        validation / benchmark / final reports
artifacts/      failures, minimized counterexamples, run logs
solution1..N    created by the agent after intake (N = 2)
```

## How to open

1. Open the repo root in OpenCode.
2. Prompt: “Start the problem workflow for `problems/The Missing Number`. Read AGENTS.md and all problem files, inspect assets, ask me the intake questions in docs/INTAKE.md in one compact interaction, and wait for my answers. Do not code yet.”
3. Answer the intake, then ask it to proceed with generation/validation per AGENTS.md.

## One-line summary

> You are given an array of \(n-1\) distinct integers. Every integer is between \(1\) and \(n\), inclusive.

Editing `STATEMENT.md` is forbidden — clarifications belong in `PROBLEM.md`.