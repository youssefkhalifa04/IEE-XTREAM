#!/usr/bin/env python3
"""Deterministic test generator + independent reference oracle for
'the-missing-number'. Runs inside the problem-level validation image
(see problem-root Dockerfile), never on the host.

Oracle policy (AGENTS.md Phase 4):
  - n <= 100_000: expected value from an independent Python set-difference oracle
    that implements the problem *definition* literally (no shared algorithm with
    the C++/Go candidates).
  - n >  100_000: expected value known by construction (the generator removes a
    chosen element from the complete permutation, so the missing value is known
    exactly without running any candidate-like algorithm).
Seed: config.yaml testing.random_seed = 20261020.
"""
import json
import os
import random

SEED = 20261020
ORACLE_MAX_N = 100_000
MAX_N = 10_000_000

HERE = os.path.dirname(os.path.abspath(__file__))
PROBLEM_DIR = os.path.abspath(os.path.join(HERE, "..", ".."))
TESTS_DIR = os.path.join(PROBLEM_DIR, "tests")

rng = random.Random(SEED)
entries = []


def oracle_setdiff(arr, n):
    """Reference oracle: literal set difference over the problem definition."""
    s = set(range(1, n + 1))
    s.difference_update(arr)
    assert len(s) == 1, "invalid test construction: %d missing values" % (len(s) - 1 + 1)
    return s.pop()


def write_test(rel_dir, name, n, arr, category, expected=None, source=None):
    assert len(arr) == n - 1
    if expected is None:
        if n <= ORACLE_MAX_N:
            expected = oracle_setdiff(arr, n)
            source = "oracle_setdiff"
        else:
            raise ValueError("large test %s must pass expected/source explicitly" % name)
    d = os.path.join(TESTS_DIR, rel_dir)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, name + ".in"), "w") as f:
        f.write("%d\n" % n)
        f.write(" ".join(map(str, arr)))
        f.write("\n")
    with open(os.path.join(d, name + ".out"), "w") as f:
        f.write("%d\n" % expected)
    entries.append({
        "name": "%s/%s" % (rel_dir, name),
        "category": category,
        "input": "%s/%s.in" % (rel_dir, name),
        "expected": "%s/%s.out" % (rel_dir, name),
        "n": n,
        "missing": expected,
        "expected_source": source,
    })


def shuffled_missing(n, missing):
    arr = [x for x in range(1, n + 1) if x != missing]
    rng.shuffle(arr)
    return arr


# ---------------------------------------------------------------- samples
write_test("samples", "1", 5, [2, 3, 1, 5], "sample", expected=4, source="statement")
write_test("samples", "2", 2, [1], "sample", expected=2, source="statement")

# ---------------------------------------------------------------- edge cases
write_test("edge_cases", "min_n_missing_1", 2, [2], "edge")
write_test("edge_cases", "min_n_missing_2", 2, [1], "edge")
write_test("edge_cases", "missing_first_sorted", 5, [2, 3, 4, 5], "edge")
write_test("edge_cases", "missing_last_sorted", 5, [1, 2, 3, 4], "edge")
write_test("edge_cases", "reversed_missing_middle", 1000,
           [x for x in range(1000, 0, -1) if x != 500], "edge")
write_test("edge_cases", "medium_missing_middle", 1_000_000,
           [x for x in range(1, 1_000_001) if x != 500_000], "edge",
           expected=500_000, source="construction")

# ---------------------------------------------------------------- adversarial
# n = 65536: n(n+1)/2 = 2_147_516_416 > 2^31-1 -> a 32-bit total overflows.
write_test("adversarial", "overflow_boundary_2_31", 65_536,
           shuffled_missing(65_536, 12_345), "adversarial")
# Max size, missing = 1: total ~5e13 (64-bit stress) and first-element boundary.
big = list(range(2, MAX_N + 1))          # sorted, missing 1
write_test("adversarial", "large_missing_first", MAX_N, big, "adversarial",
           expected=1, source="construction")
del big
# Max size, missing = n: last-element boundary.
big = list(range(1, MAX_N))              # sorted, missing n
write_test("adversarial", "large_missing_last", MAX_N, big, "adversarial",
           expected=MAX_N, source="construction")
del big

# ---------------------------------------------------------------- random (differential)
for i in range(40):
    n = rng.randint(2, 200)
    missing = rng.randint(1, n)
    write_test("generated", "small_%02d" % i, n, shuffled_missing(n, missing), "random_small")
for i in range(10):
    n = rng.randint(1_000, ORACLE_MAX_N)
    missing = rng.randint(1, n)
    write_test("generated", "medium_%02d" % i, n, shuffled_missing(n, missing), "random_medium")

# Max-size shuffled stress, expected by construction.
missing = rng.randint(1, MAX_N)
write_test("generated", "large_shuffled", MAX_N, shuffled_missing(MAX_N, missing),
           "random_large", expected=missing, source="construction")

with open(os.path.join(TESTS_DIR, "index.json"), "w") as f:
    json.dump({"seed": SEED, "tests": entries}, f, indent=1)

print("generated %d tests under %s" % (len(entries), TESTS_DIR))
