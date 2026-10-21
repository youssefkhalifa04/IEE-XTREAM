# AGENTS.md — IEEEXtreme Multi-Solution Solver

## Mission

Build and operate a local-first, AI-assisted competitive-programming workflow. Every problem lives in its own directory. A user creates a problem folder, adds the statement/assets, launches one prompt, answers an interactive intake, and the agent produces one or more independently reasoned solutions with reproducible Docker-based validation.

The AI proposes algorithms and code. Deterministic tools own compilation, test execution, resource measurements, validation status, and reports. Never claim hidden-test acceptance or an official score without an actual judge result.

## Non-negotiable rules

1. Read the problem folder's `PROBLEM.md`, `STATEMENT.md`, assets, and local instructions before solving.
2. Ask the user the intake questions in `docs/INTAKE.md` before implementation. Ask all relevant questions in one compact interaction where practical. Accept `unknown`, `recommend`, or `use defaults` where safe.
3. Do not ask questions whose answers are already explicit in the statement or supplied files. Summarize inferred facts and ask the user to confirm only consequential ambiguities.
4. Do not silently invent constraints, input guarantees, time limits, memory limits, compiler versions, or required language.
5. Support only these target languages unless the user explicitly approves extending the registry: C, C++, Java, Rust, Go.
6. The user specifies the requested number of solutions, `N`, during intake. Generate exactly `N` candidate solution directories unless the user changes the request or a documented blocker prevents it.
7. Solutions must differ in algorithmic reasoning where the problem admits meaningful alternatives. Do not merely rename variables or reformat the same algorithm. Different languages alone do not count as different approaches.
8. If meaningful algorithmic alternatives do not exist, explain this and vary implementation strategy only when it provides a real trade-off. Never fabricate diversity.
9. Each solution must declare its language, algorithm, correctness rationale, complexity, build/run commands, and validation status.
10. Each problem must have a root `Dockerfile`. Each solution must also have its own Dockerfile so languages and dependencies remain isolated. Use pinned toolchains/images and document unavoidable floating tags.
11. Run generated code only in restricted Docker containers, never directly on the host.
12. Never let candidate code access API keys, credentials, the Docker socket, host home directories, or unrelated files.
13. A model's claim, a reviewer model's approval, and a successful sample run are not proofs of correctness.
14. Never modify expected outputs merely to make a candidate pass. Expected outputs come from the statement, a justified oracle, or a reviewed reference implementation.
15. Preserve every candidate and failure artifact. Never overwrite the best validated solution with an unvalidated edit.
16. Bound model calls, retries, runtime, test generation, and repair rounds. Stop and report when budgets are exhausted.
17. Record evidence and distinguish static estimates, actual local measurements, and official judge outcomes.
18. Re-run the complete regression suite after any candidate change and before promoting a candidate.
19. Do not use unauthorized hidden tests, contest infrastructure, or another participant's environment. Follow current IEEEXtreme rules for AI and external-tool usage.
20. If the environment cannot enforce a requested security/resource limit, disclose the limitation.

## Per-problem workflow

### Phase 0 — Intake and clarification
- Inspect the complete statement and all assets.
- Extract objective, input/output, constraints, examples, numeric ranges, time/memory limits, language requirements, and special rules.
- Ask the intake questions in `docs/INTAKE.md`.
- Write confirmed answers to the problem's `PROBLEM.md`.
- If a critical ambiguity remains, stop before implementation and ask a focused follow-up.

### Phase 1 — Independent design
- Generate up to the configured number of independent algorithm proposals.
- For each, document the idea, correctness argument, time complexity, auxiliary space, overflow/precision concerns, and failure modes.
- Prefer independent proposals that do not see one another's detailed implementation.
- Have a reviewer challenge the reasoning and construct counterexamples.
- Select candidates based on correctness reasoning and constraint fit, not model vote count.

### Phase 2 — Candidate implementation
- Create `solution1/` through `solutionN/` under the problem folder.
- Choose languages according to user preferences and the supported language registry.
- If the user asks for language diversity, use different supported languages where sensible; do not sacrifice correctness or make unjustified claims about language-specific performance.
- Each solution contains source, `SOLUTION.md`, `Dockerfile`, tests or test references, and a machine-readable `manifest.json`.
- Keep a candidate's source immutable once a validation report references its checksum. Fixes create a new version or a new candidate.

### Phase 3 — Docker build and execution
- Build each solution's Docker image separately.
- The problem-root `Dockerfile` is the common orchestration/validation image and must not be used as a reason to execute untrusted solution code on the host.
- Use non-root execution, no network, CPU/memory/PID limits, wall-clock timeouts, read-only root filesystem where feasible, bounded writable temporary storage, dropped capabilities, and narrowly scoped input/output mounts.
- Never mount the Docker socket or pass secrets into candidate containers.
- Capture compiler output, exit code, stdout, stderr, timeout status, and available resource measurements.
- Clean up containers safely even after failures.

### Phase 4 — Validation
Run, where applicable:
1. Every sample from the statement.
2. Boundary and edge cases.
3. Adversarial cases derived from likely incorrect approaches.
4. Reproducible randomized tests.
5. Differential tests against an independently reasoned, trusted brute-force/reference implementation for small inputs.
6. Regression tests for every discovered bug.
7. Maximum-size/stress tests compatible with the available environment.
8. Formatting/output checks.

Minimize and preserve failing inputs. A differential test is unavailable—not passed—if no trustworthy oracle exists. Random testing supplements, not replaces, correctness reasoning.

### Phase 5 — Performance
- Analyze theoretical time and space complexity against maximum constraints.
- Measure runtime and peak memory in the configured environment.
- Record image/compiler versions, limits, input sizes, trial count, and measurement method.
- Distinguish estimates from measurements. Local measurements do not exactly predict official judge behavior.
- Do not optimize code that is not yet correct.

### Phase 6 — Iterate
- Classify failures: specification, algorithm, implementation, parsing/output, numeric overflow, compile/runtime, performance, environment, or test-oracle issue.
- Reproduce the failure and preserve its input/logs.
- Request a targeted repair or a genuinely different algorithm.
- Create a new candidate version.
- Run targeted tests, then the full regression suite.
- Promote only if correctness evidence is not weakened and performance is acceptable.

### Phase 7 — Final gate
A solution is `READY_FOR_SUBMISSION` only when:
- Its source and language are known and checksum recorded.
- The intended compiler/runtime builds it successfully.
- All supplied samples pass.
- Relevant edge cases and regression tests pass.
- No unresolved differential-test mismatch remains.
- A defensible correctness argument exists.
- Complexity is compatible with known limits.
- Performance evidence is adequate for the stated constraints.
- The exact final source has been revalidated.

If a mandatory item is unknown or blocked, mark `NOT_READY` or `BLOCKED`; never infer a pass.

## Budgets and stopping

Use the per-problem settings unless the user explicitly overrides them. Suggested defaults:
- Maximum 2 independent initial algorithm proposals per requested solution slot.
- Maximum 6 repair/implementation rounds per candidate.
- Maximum 3 transient provider retries with bounded backoff.
- Explicit model-call/token budget and total wall-clock budget.
- Explicit test-generation and stress-test time budgets.

Centralize these values in `config.yaml`. When a budget is exhausted, preserve the best candidate and report what remains unverified. Do not loop indefinitely.

## Required per-problem artifacts

At minimum:
- `STATEMENT.md`: original problem statement or a faithful local copy.
- `PROBLEM.md`: confirmed constraints and intake answers.
- `README.md`: how to build, test, and inspect results.
- `Dockerfile`: problem-level validation/orchestration image.
- `config.yaml`: languages, requested solution count, limits, and budgets.
- `solution1/` ... `solutionN/`: independent candidates.
- `reports/`: validation, benchmark, and final readiness reports.
- `tests/`: samples, edge cases, generated tests, regressions.
- `artifacts/`: minimized counterexamples and execution logs, excluding secrets.

## Status vocabulary

Use only explicit statuses such as:
`NOT_RUN`, `PASS`, `FAIL`, `BLOCKED`, `UNKNOWN`, `NOT_READY`, `READY_FOR_SUBMISSION`.

Never treat missing evidence as `PASS`. Official judge score is `UNKNOWN` until returned by an authorized judge.

## Final report

For each solution, report:
- Candidate ID and source checksum.
- Language/toolchain.
- Algorithm and correctness rationale.
- Estimated time and auxiliary-space complexity.
- Compilation and test results.
- Differential-testing status and oracle description.
- Runtime and peak memory with environment details.
- Known risks and unresolved checks.
- Readiness status.
- Official judge result, or `UNKNOWN`.

Also include a comparison table across all requested solutions. Do not rank solutions solely by noisy benchmark differences.
