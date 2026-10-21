# OpenCode Implementation Brief — IEEEXtreme AI Solver

## Role

Act as a senior software architect and Python engineer implementing a local-first, multi-model competitive programming solver.

Read the existing `AGENTS.md` completely and follow it as the governing engineering specification. Preserve its correctness requirements, independent validation, bounded iteration, candidate preservation, and truthful readiness reporting.

Do not weaken an acceptance criterion to make a feature appear complete.

## Objective

Build a CLI application that accepts a competitive programming problem, coordinates multiple AI models, generates candidate solutions in configurable programming languages, executes them in Docker, tests correctness, measures performance, and produces an evidence-based readiness report.

The application must be useful even when only one model provider is configured.

## Architecture requirements

### 1. Orchestration

Implement a deterministic Python orchestration layer.

Responsibilities:

- Maintain explicit workflow states.
- Persist state after meaningful transitions.
- Track candidate versions and test results.
- Apply global iteration, time, token, and API-call budgets.
- Handle provider errors and execution timeouts.
- Support resuming an interrupted problem.
- Preserve known-good candidates.
- Record an audit trail of decisions and tool results.

AI models must not control the orchestration state directly. The orchestrator validates model responses and determines the next action.

### 2. AI provider abstraction

Define a provider-neutral interface for:

- Algorithm proposals.
- Code generation.
- Independent review.
- Failure analysis.
- Targeted code repair.

Support multiple configurable model providers through adapters.

Keep credentials in environment variables or a supported secrets mechanism. Never write API keys into logs, source files, prompts stored in artifacts, or reports.

Validate structured model responses. Handle malformed responses, rate limits, unavailable models, and token limits without corrupting candidate state.

Make model selection configurable rather than hardcoding a single provider.

### 3. Problem specification

Create a structured problem representation containing:

- Original statement.
- Input/output specification.
- Constraints.
- Examples and expected outputs.
- Time and memory limits.
- Required language, if specified.
- Assumptions and unresolved ambiguities.

Preserve the original statement unchanged.

Do not assume that arbitrary natural-language statements can always be parsed perfectly. Mark uncertain extractions for review.

### 4. Algorithm candidates

Represent each candidate with:

- Unique identifier and parent candidate identifier.
- Algorithm description.
- Correctness argument.
- Time complexity estimate.
- Auxiliary space estimate.
- Source file and checksum.
- Language and compiler/runtime version.
- Validation results.
- Performance measurements.
- Known risks.

Use immutable candidate versions. Create a new candidate for each code change.

An implementation cannot be labeled correct solely because a model or reviewer approves it.

### 5. Language adapters

Implement a common language-adapter interface.

Initially support:

- C++17.
- C++20.
- Python 3.
- Rust
- Go

The adapter must define source naming, compilation, execution, runtime settings, and environment requirements.

Pin execution environments and compiler versions. Do not build shell commands by concatenating untrusted problem text or generated source content.

### 6. Docker execution

All candidate compilation and execution must occur inside isolated Docker containers.

Requirements:

- Enforce wall-clock timeouts.
- Enforce memory and CPU limits.
- Disable networking by default.
- Run as a non-root user where feasible.
- Use read-only root filesystems where practical.
- Use bounded writable temporary storage.
- Drop unnecessary Linux capabilities.
- Apply process-count limits.
- Avoid host filesystem mounts beyond explicitly required, narrowly scoped input and output locations.
- Do not mount the Docker socket into candidate containers.
- Capture stdout, stderr, exit code, timeout status, and resource measurements.
- Terminate the execution process tree when limits are exceeded.
- Clean up temporary containers and artifacts safely.

Treat AI-generated code as untrusted. Do not execute it directly on the host.

Document the platform-specific limitations of resource enforcement.

### 7. Test harness

Implement:

1. Sample tests.
2. Explicit boundary tests.
3. Problem-specific adversarial tests.
4. Reproducible randomized tests.
5. Differential tests against an independently implemented, trusted reference when feasible.
6. Regression tests for every discovered failure.

Save failing inputs and expected versus actual outputs.

Support counterexample minimization where feasible.

The reference implementation must be independently reasoned about. Never assume it is correct simply because it differs from the optimized implementation.

If no trusted oracle is available, report differential testing as unavailable rather than passed.

### 8. Performance evaluation

Measure runtime and peak memory inside the execution environment.

Record the tested input sizes, compiler/runtime configuration, container limits, trial counts, and measurement method.

Analyze theoretical complexity separately from measured performance.

Do not claim that a solution satisfies an official time or memory limit when the limit is unknown or the benchmark is not representative.

### 9. Iteration controller

Implement a bounded feedback loop:

1. Select an algorithm candidate.
2. Generate the implementation.
3. Compile and run tests.
4. Classify failures.
5. Produce a focused repair or alternative proposal.
6. Create a new candidate.
7. Run the relevant tests.
8. Rerun the full regression suite before promoting the candidate.
9. Stop when the budget is exhausted or the stopping criteria are met.

Default starting budgets:

- Maximum 6 implementation or repair rounds per problem.
- Maximum 2 independent initial algorithm proposals.
- Maximum 1 additional review pass per candidate before testing.
- Maximum 3 provider retries for transient errors, with bounded backoff.
- Configurable wall-clock and model-token budgets.

These are initial defaults, not universal optimal values. Centralize all budgets in configuration.

When a budget is exhausted, preserve the best candidate and report the unresolved issue. Never loop indefinitely.

### 10. Readiness and reporting

Implement explicit states:

- RECEIVED
- SPECIFIED
- ANALYZED
- IMPLEMENTED
- COMPILED
- TESTED
- BENCHMARKED
- READY_FOR_SUBMISSION
- NOT_READY
- BLOCKED

Persist the evidence supporting every transition.

The final report must distinguish:

- Verified facts.
- Static analysis and complexity estimates.
- Locally measured results.
- Unverified assumptions.
- Remaining risks.
- Official judge results, if actually available.

Do not fabricate official scores, hidden-test outcomes, memory measurements, or successful execution.

A local PASS is not a guarantee of acceptance.

## Implementation workflow

Work in approved, incremental stages.

### Stage 1 — Foundation

- Inspect the repository and existing instructions.
- Produce a concise implementation plan.
- Define core interfaces and data models.
- Establish configuration and structured logging.
- Add unit tests.
- Implement candidate manifests and workflow states.

### Stage 2 — Execution engine

- Implement language adapters.
- Implement Docker compilation and execution.
- Add timeout and resource-limit handling.
- Test failures, cleanup, malformed input, and process termination.

### Stage 3 — Validation engine

- Implement sample and boundary tests.
- Add deterministic random generators.
- Add differential testing and regression storage.
- Implement benchmark collection.

### Stage 4 — AI integration

- Add the provider abstraction.
- Implement independent algorithm proposals.
- Add reviewer and implementation roles.
- Add bounded failure-driven repair.
- Test malformed model responses and provider failures.

### Stage 5 — CLI and reports

Provide commands equivalent to:

```
iex solve <problem-path>
iex test <problem-id>
iex benchmark <problem-id>
iex report <problem-id>
iex resume <problem-id>
```

Use a consistent command-line interface and document the exact invocation syntax.

### Stage 6 — End-to-end verification

Use small, deterministic fixture problems with known solutions.

Include at least:

- One arithmetic problem.
- One array or string problem.
- One problem suitable for differential testing against brute force.
- One intentionally incorrect candidate.
- One program that exceeds a timeout.
- One program that exceeds a memory limit, where the environment supports reliable enforcement.

Verify both successful paths and failure paths.

## Engineering rules

- Use type hints and clear interfaces.
- Keep orchestration separate from model calls and execution.
- Prefer small, testable modules.
- Use structured errors and explicit statuses.
- Make randomness reproducible.
- Avoid unnecessary dependencies.
- Never swallow validation failures.
- Never silently promote an unvalidated candidate.
- Never commit secrets or generated temporary artifacts.
- Write unit and integration tests for meaningful functionality.
- Do not claim a stage is complete until its tests have actually run.

## Deliverables

Produce:

1. A working Python package.
2. Updated documentation and setup instructions.
3. Configuration examples without real credentials.
4. Docker execution definitions.
5. Unit and integration tests.
6. A sample problem fixture.
7. An example validation report.
8. A clear list of supported languages and limitations.

## Definition of done

The MVP is complete only when a sample problem can pass through the entire implemented pipeline, including actual compilation/execution, automated validation, bounded iteration, artifact preservation, and final report generation.

Report any unimplemented feature explicitly.

Begin by inspecting the repository and proposing the Stage 1 implementation plan. Do not implement every stage at once. Wait for approval of the plan before making changes.