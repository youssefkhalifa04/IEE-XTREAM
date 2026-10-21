# Per-Problem Workflow

## Create a problem

1. Copy `templates/problem/` to `problems/<problem-id>/`.
2. Add the full statement to `STATEMENT.md`.
3. Put diagrams, PDFs, sample files, and supporting material in `assets/`.
4. Start OpenCode with the repository open.

## First prompt

```text
Start the workflow for problems/<problem-id>.
Read the root AGENTS.md and all files/assets in this problem folder.
Extract what is already known, then ask the relevant questions from docs/INTAKE.md in one compact interaction.
Do not implement code until I answer and the specification is recorded.
```

## After intake

```text
Proceed using the confirmed problem specification.
Generate exactly the requested number of candidate solutions.
Have candidates use genuinely different algorithms where meaningful; use the requested supported languages where practical.
Create the problem-level Dockerfile and a separate Dockerfile for each solution.
Compile and execute candidates only in restricted Docker containers.
Run samples, edge cases, adversarial tests, reproducible random tests, differential tests where a trusted oracle exists, regression tests, and stress tests within the configured budget.
Preserve all candidate versions and failures.
Produce a comparison report and readiness status for every solution.
Follow AGENTS.md. Do not claim official acceptance or score without judge evidence.
```

## Suggested commands

The implementation should expose a CLI with behavior equivalent to:

```bash
iex new <problem-id>
iex solve problems/<problem-id>
iex test problems/<problem-id>
iex benchmark problems/<problem-id>
iex report problems/<problem-id>
iex resume problems/<problem-id>
```

These commands are target interfaces; do not document them as working until the implementation exists.

## Solution directory contract

Each `solutionN/` should contain:
- `SOLUTION.md`: algorithm, proof sketch, complexity, trade-offs, risks.
- `manifest.json`: candidate ID, language, toolchain, source checksum, status.
- `Dockerfile`: pinned build/runtime environment for this candidate.
- source files.
- optional solution-specific tests or scripts, if required.

The problem-level `Dockerfile` supplies common validation/orchestration dependencies. It does not replace per-solution Dockerfiles.

## Validation gates

- A candidate edit invalidates prior build/test/benchmark results for that candidate version.
- Only passing candidates proceed to full performance benchmarking.
- A final report lists evidence, environment, missing checks, and risks.
- No trusted oracle means differential testing is `UNKNOWN` or `BLOCKED`, never `PASS`.
