# Recommended OpenCode Skills

Skills are optional, focused instruction packages. Install only skills that add a concrete capability; avoid overlapping skills that cause conflicting workflows. Verify current installation instructions and trust the source before installing third-party content.

## Recommended skill categories

### 1. Competitive programming / algorithm design — highest priority
Look for a maintained skill that helps with:
- constraint extraction;
- algorithm selection and correctness proofs;
- complexity analysis;
- adversarial case design;
- brute-force reference solutions;
- differential testing.

It must not replace the deterministic validation requirements in `AGENTS.md`.

### 2. Test-driven development (TDD)
Useful for implementing the orchestrator, language adapters, state machine, and regression harness. Require tests before marking a module complete.

### 3. Python engineering
Useful for typed interfaces, clean package structure, subprocess management, structured logging, and reliable CLI design.

### 4. Docker / container security
Useful for secure build/run definitions, least privilege, resource controls, cleanup, and reproducible toolchains. Review any commands that affect the host before running them.

### 5. Code review / adversarial review
Useful for challenging algorithm proofs, detecting edge cases, and reviewing orchestration/security code. The review must remain advisory; actual tests and evidence determine status.

### 6. Property-based and differential testing
Useful for reproducible generators, invariants, shrinking/minimization, and regression test creation. Integrate with the actual test harness rather than creating a disconnected workflow.

## Installation policy

- Prefer official OpenCode documentation and well-maintained, transparent repositories.
- Inspect a skill's instructions before trusting it.
- Pin versions or commits where the distribution supports it.
- Do not grant broad permissions just because a skill requests them.
- Do not install multiple skills that duplicate the same role without a clear reason.
- Do not let a skill override root `AGENTS.md`, disable tests, claim unobserved results, or access unauthorized contest data.
- Never put secrets in skill files.

## Initial minimal set

Start with no more than three complementary skills:
1. Competitive programming / algorithmic reasoning.
2. TDD / test engineering.
3. Docker security / containerized execution.

Add Python engineering or adversarial review later if the first three do not already cover them. Skill names and installation commands must be verified against the current OpenCode skill ecosystem before use; do not guess package identifiers.
