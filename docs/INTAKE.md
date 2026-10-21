# Problem Intake Questions

Ask the questions below before implementation. First inspect the statement and assets. Do not ask the user to repeat facts already explicit in the materials. Present extracted facts for confirmation when they materially affect the solution.

Ask in one compact interaction, grouping related questions. Allow answers such as `recommend`, `unknown`, and `use defaults` when appropriate.

## Required questions

1. **Solution count:** How many independent candidate solutions do you want? (`N`; default recommendation: 2)
2. **Language preferences:** Which languages should be used, and should candidates use different languages? Supported: C, C++, Java, Rust, Go. Ask whether any language is required by the judge.
3. **Time limit:** What is the official time limit per test case/program? Include units. If unknown, mark unknown.
4. **Memory limit:** What is the official memory limit? Include units. If unknown, mark unknown.
5. **Compiler/runtime:** Are compiler versions, language standards, or runtime versions specified? If not, use the repository's pinned defaults.
6. **Input scale:** Are there additional limits not explicit in the statement, such as the sum of N across test cases?
7. **Output requirements:** Is exact formatting required? Are multiple valid outputs accepted? Are floating-point tolerances specified?
8. **Solution goal:** Should candidates prioritize simplest provably correct approach, best asymptotic complexity, practical speed, memory efficiency, or a comparison of trade-offs?
9. **Assets/oracles:** Are there extra examples, official constraints, diagrams, sample files, or a trusted brute-force/reference implementation?
10. **Execution environment:** What OS/architecture or judge environment is known? If unknown, use portable pinned containers and state uncertainty.
11. **Budget:** What is the available time/model-call budget? If unspecified, use configured bounded defaults.
12. **Special constraints:** Any forbidden libraries, recursion limits, stack constraints, multi-test-case requirements, or other restrictions?

## Useful optional questions

Ask only when relevant:
- Is there a preferred algorithm family to explore or avoid?
- Should each solution use a different algorithm, a different language, or both?
- Should an intentionally simple brute-force solution be included as a reference candidate, or kept only as a test oracle?
- Is there a required main-class name or source filename?
- Does the judge require one source file, or can submissions include multiple files?
- Is local performance comparison important, or is theoretical feasibility sufficient?

## Intake behavior

1. Report facts already extracted from the statement.
2. Ask only unresolved or preference-based questions.
3. Mark answers as `USER_CONFIRMED`, `STATEMENT_EXPLICIT`, `INFERRED`, or `UNKNOWN`.
4. Write answers to `PROBLEM.md` and `config.yaml`.
5. If the user requests `recommend`, explain the selected default briefly.
6. If an unknown value is mandatory to decide safely, pause and ask a focused follow-up.
7. Never fabricate time/memory limits or official environment details.
