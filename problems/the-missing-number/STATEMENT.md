# The Missing Number

> **Status:** RECEIVED → INTAKE_REQUIRED
> **Problem ID:** `The Missing Number`
> **Generated:** 2026-10-20T15:04:51Z by `problem-builder.html`.
> This file is the immutable problem record — clarify via intake, never rewrite the statement.

## 1. Problem description

You are given an array of \(n-1\) distinct integers. Every integer is between \(1\) and \(n\), inclusive.

Exactly one integer from the range \([1,n]\) is missing from the array.

Your task is to find the missing integer.

## 2. Input specification

The first line contains an integer \(n\) (\(2 \le n \le 10^7\)).



The second line contains \(n-1\) distinct integers \(a_1,a_2,\ldots,a_{n-1}\), where \(1 \le a_i \le n\).

## 3. Output specification

Print the missing integer.

## 4. Test case structure

[[UNKNOWN — single test case per run, or first line T = number of cases? Confirm on intake.]]

## 5. Constraints

| resource | value |
|---|---|
| time limit | 1 s |
| memory limit | 256 MB |

**Numeric constraints (verbatim):**

```
The first line contains an integer \(n\) (\(2 \le n \le 10^7\)).



The second line contains \(n-1\) distinct integers \(a_1,a_2,\ldots,a_{n-1}\), where \(1 \le a_i \le n\).
```

## 6. Examples

### Example 1

**Input**
```

5
2 3 1 5
```

**Expected output**
```
4
```

### Example 2

**Input**
```
2
1
```

**Expected output**
```
2
```

## 7. Assets

None.

## 8. Requirements for this problem

- **Requested candidate solutions (N):** 2
- **Languages:** cpp, go
- **Distinct algorithms per candidate required where meaningful:** yes
- **Prefer language diversity across candidates:** yes
- **Solution goal:** recommend (agent picks)

## Intake checklist before implementation

- [UNKNOWN] Multi-test format not stated — ask the user (docs/INTAKE.md Q12).
- [UNKNOWN] Output matching rules unclear — ask the user (docs/INTAKE.md Q7).
- [UNKNOWN] Contest/problem source not given (optional).
- [UNKNOWN] No assets supplied (may be fine for a text-only problem).

> Workflow: repo-root `AGENTS.md` Phases 0-7 must be followed. Record intake answers in `PROBLEM.md` and `config.yaml` **before** any code.