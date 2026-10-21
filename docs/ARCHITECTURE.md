# Architecture

## Goals

- One folder per problem.
- A single prompt starts intake and workflow.
- The agent asks useful clarifying questions before coding.
- The user chooses the requested number of solutions and language preferences.
- Candidate solutions use genuinely different reasoning when possible.
- C, C++, Java, Rust, and Go are supported through a language registry.
- Every problem has a root `Dockerfile`; every candidate solution has its own `Dockerfile`.
- Validation is performed by deterministic tools independently of AI judgments.
- All loops, model calls, tests, and execution are bounded and auditable.

## Components

### 1. OpenCode agent layer

Reads root `AGENTS.md` and per-problem files. Handles clarification, algorithm design, code generation, review, and targeted repair. It does not directly set test outcomes or readiness states.

### 2. Python orchestrator

Owns workflow state, budgets, candidate identity, persistence, tool invocation, and stop conditions. It validates model output and records transitions. The CLI should expose `new`, `solve`, `test`, `benchmark`, `report`, and `resume` operations.

### 3. Problem specification

Stores the original statement separately from structured extracted facts. Track the provenance of each constraint: explicit statement, user-confirmed answer, or inferred/uncertain.

### 4. Model provider adapter

Offers common operations for independent algorithm proposals, implementation, review, and repair. Provider selection and model IDs live in configuration. Use independent initial proposals before exposing one model's detailed solution to another.

### 5. Candidate manager

Each solution is a separate directory and has a manifest, source, explanation, Dockerfile, and report references. A source checksum identifies the exact code validated. Any edit creates a new version or candidate snapshot.

### 6. Language registry

Each adapter provides:
- language ID and version;
- source file conventions;
- build command;
- execution command;
- Docker base image/toolchain;
- expected artifact;
- runtime and portability notes.

Supported IDs: `c`, `cpp`, `java`, `rust`, `go`. The registry is the only place where language-specific commands are defined.

### 7. Docker execution

- Problem-level `Dockerfile`: builds a reusable validation/orchestration environment; it is not a privileged runner.
- Per-solution `Dockerfile`: builds that solution with its own pinned language toolchain.
- Candidate containers: no network, non-root user, CPU/memory/PID/time limits, limited writable storage, no secrets, no Docker socket, and narrow input/output mounts.
- The orchestrator records image digest/tag, command, exit code, stdout/stderr, timing, and memory data where supported.

Do not dynamically construct shell commands from statement text or model output. Use argument arrays and validated paths. A Dockerfile is not by itself a complete security sandbox; use host-level isolation appropriate to the threat model.

### 8. Test engine

Runs samples, edge cases, adversarial tests, deterministic generated tests, differential tests, and regression cases. Stores random seeds and minimized failures. A reference oracle must have a defensible correctness argument.

### 9. Benchmark engine

Runs only candidates that pass correctness gates. Measures time and memory under controlled limits, records environment details, and keeps complexity estimates separate from measurements.

### 10. Reporting

Produces:
- `reports/solution1-validation.md` etc.;
- `reports/benchmark.md`;
- `reports/final-report.md`;
- machine-readable JSON manifests and results.

Statuses are evidence-based: `NOT_RUN`, `PASS`, `FAIL`, `BLOCKED`, `UNKNOWN`, `NOT_READY`, `READY_FOR_SUBMISSION`.

## State machine

```text
RECEIVED
  -> INTAKE_REQUIRED
  -> SPECIFIED
  -> ANALYZED
  -> IMPLEMENTED
  -> COMPILED
  -> TESTED
  -> BENCHMARKED
  -> READY_FOR_SUBMISSION

Any stage may transition to BLOCKED or NOT_READY.
Any candidate edit invalidates downstream validation for that version.
```

The exact state names may be refined in implementation, but transitions must be explicit and persisted.

## Candidate diversity

The user chooses `N`. Create exactly N candidate slots. Each slot should record its intended distinction before implementation, such as:
- different asymptotic algorithm;
- alternative data structure;
- iterative versus recursive approach when relevant;
- different algorithmic decomposition;
- same algorithm in another requested language, explicitly labeled as language comparison rather than algorithmic diversity.

Do not claim distinct algorithms when they are functionally the same. If the problem has only one practical approach, explain that constraint.

## Model budget policy

Centralize per-problem controls:
- maximum initial proposals;
- maximum repair rounds per candidate;
- provider retry count;
- total model-call/token budget;
- wall-clock deadline;
- maximum generated tests;
- stress-test budget.

If a budget expires, retain the best candidate and report incomplete validation. Never loop indefinitely.

## Suggested implementation sequence

1. Folder/template workflow, schema, state machine, and candidate manifests.
2. Docker language registry and execution with limits.
3. Samples and output comparison.
4. Edge cases, random tests, differential tests, and regression persistence.
5. Provider adapters and independent model roles.
6. Bounded iteration and candidate selection.
7. Benchmarking, final reports, and resume support.
8. Integration/security tests and competition-day rehearsal.
