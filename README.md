# IEEEXtreme Solver Workspace

A local-first, AI-assisted workflow for solving IEEEXtreme problems using multiple AI models, independent candidate solutions, Docker-based execution, automated testing, and evidence-backed reports.

## Core idea

Each problem is an isolated folder. Add the statement and relevant assets, launch the problem workflow, answer a short intake, and request `N` solutions. The agent creates `solution1/` through `solutionN/`, potentially using different algorithms and supported languages, then validates each candidate independently.

**AI generates proposals; the test harness and execution tools produce validation evidence.** Local validation never guarantees acceptance on hidden judge tests.

## Supported solution languages

- C
- C++
- Java
- Rust
- Go

Use pinned compiler/runtime versions and Docker images. See `docs/ARCHITECTURE.md`.

## Repository layout

```text
ieeextreme-solver/
├── AGENTS.md
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── INTAKE.md
│   ├── PROBLEM_WORKFLOW.md
│   ├── SECURITY.md
│   └── SKILLS.md
├── templates/problem/
│   ├── README.md
│   ├── STATEMENT.md
│   ├── PROBLEM.md
│   └── config.yaml
├── problems/
│   ├── .gitkeep
│   └── <problem-id>/
│       ├── README.md
│       ├── STATEMENT.md
│       ├── PROBLEM.md
│       ├── config.yaml
│       ├── Dockerfile
│       ├── assets/
│       ├── tests/
│       ├── reports/
│       ├── artifacts/
│       └── solution1/ ... solutionN/
└── src/ ...
```

The source-code implementation is built incrementally; the documentation describes the intended contracts.

## Start a new problem

Two ways to create the folder:

1. **Problem Builder (recommended):** open `problem-builder.html` in Chrome or Edge, paste the statement/examples/images, and click **Create in /problems**. It writes `STATEMENT.md`, `PROBLEM.md`, `README.md`, `config.yaml`, the folder skeleton, and copies assets automatically. Firefox/Safari: use **Download .zip** and extract into `problems/`.
   - **Import problem:** don't feel like typing? Take a screenshot of the statement, click **🃽 Import problem**, copy the extraction prompt, send prompt + screenshot to ChatGPT/Gemini, and paste the JSON the model replies with (markdown fences are tolerated). The form fills itself; adjust anything before creating. Fields the model left empty stay flagged `UNKNOWN` for the intake.
2. **Manual:** copy `templates/problem/` to `problems/<problem-id>/`.

Then (only for the manual route — the Problem Builder fills these for you):
1. Put the complete statement in `STATEMENT.md`.
2. Put diagrams, input files, PDFs, or other supporting material in `assets/`.
3. Open the repository in OpenCode.
4. Prompt it with:

   > Start the problem workflow for `problems/<problem-id>`. Read AGENTS.md and all problem files, inspect assets, ask me the intake questions in docs/INTAKE.md in one compact interaction, and wait for my answers before designing solutions. Do not code yet.

5. After answering, prompt:

   > Proceed with the confirmed specification. Generate the requested number of independently reasoned solutions, use the configured language preferences, create Dockerfiles for the problem and every solution, run the complete validation workflow, and report evidence and unresolved risks. Follow AGENTS.md.

## Run a solution locally (the Runner)

`problem-builder.html` creates the problem; **`solution-runner.mjs` executes it**:

```bash
node solution-runner.mjs --open     # serves the UI at http://localhost:8787 (env PORT overrides)
```

- **Modes:** `docker` (default — persistent container per run: `--network none`, memory/CPU/PID limits, `no-new-privileges`, source mounted read-only; uses the solution's own Dockerfile image when present, else a pinned base image) and `direct` (host toolchains, **no sandbox** — use only with code you trust).
- **Controls:** tick test cases per group or tick all, per-run timeout/memory, comparison normalization (CRLF / trailing spaces / blank lines), manual stdin, Stop (aborts mid-run, kills the container), Save report.
- **It produces:** live stdout/stderr console, per-test PASS/FAIL/TIMEOUT/NO-EXPECTED verdicts with durations and exit codes, an expected-vs-actual diff pane.
- **Save report** writes `problems/<id>/reports/run-<ts>.md` and copies each failing test's input/expected/actual into `problems/<id>/artifacts/run-<ts>/…` (Phase-4 evidence).
- **🧠 Improvement prompt** (after a run with failures): builds a ready-to-send prompt for your coding agent / ChatGPT-Gemini that captures *this* candidate's situation — problem + candidate paths, run mode and limits, per-group stats, every failing test with verdict/duration/exit code and expected-vs-actual excerpts, a data-driven focus list (wrong answer vs I/O-bound timeouts vs runtime crashes), and the fork rules: the fix must go into a **new, never-before-used `solutionN` fork copied from the failing parent** (`solution1` stays byte-identical), `tests/` and expected outputs may not be touched, limits may not be relaxed, and the gate is "all failing tests now pass + zero regressions". Copy or download it as `.md`; if the agent is chat-only it returns the improved source in one code block that you paste into the fork yourself.
- Docker images used (pinned tags, pulled on first use): `gcc:13-bookworm`, `eclipse-temurin:21-jdk`, `rust:1.86-slim`, `golang:1.24-bookworm`, `python:3.12-slim`.

Locally measured runtime ≠ official judge behaviour. A runner PASS is evidence, not acceptance.

## Example problem folder

```text
problems/two-sum/
├── README.md
├── STATEMENT.md
├── PROBLEM.md
├── config.yaml
├── Dockerfile
├── assets/
├── tests/
│   ├── samples/
│   ├── edge_cases/
│   ├── generated/
│   └── regressions/
├── reports/
├── artifacts/
├── solution1/
│   ├── SOLUTION.md
│   ├── manifest.json
│   ├── Dockerfile
│   └── main.cpp
└── solution2/
    ├── SOLUTION.md
    ├── manifest.json
    ├── Dockerfile
    └── Main.java
```

## Important

- Do not put credentials in problem files, prompts, container images, or logs.
- Run untrusted generated code only in restricted containers.
- Keep candidates separate and preserve failures.
- Do not claim a hidden-test score or acceptance without an actual authorized judge result.
- Follow the current competition rules for AI assistance and external tools.
