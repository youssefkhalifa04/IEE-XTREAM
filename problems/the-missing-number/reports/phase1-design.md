# Phase 1 — Independent algorithm proposals (2026-10-20)

Budget: `max_initial_proposals_per_slot: 2`. Four proposals were reasoned at design level
before any implementation, two per candidate slot (cpp slot, go slot). Note: a single agent
produced the proposals; "independence" here means each proposal was evaluated on its own
correctness argument and failure modes before comparison, not by separate model instances.

## Problem restatement (post-intake)

Single test case. Line 1: `n` (2 ≤ n ≤ 10^7). Line 2: n−1 distinct integers in [1, n].
Exactly one integer in [1, n] is missing. Print it. Token-exact integer output.
TL 1 s, ML 256 MB.

## Slot 1 — C++ candidate

### Proposal A — Gauss sum identity (selected)

- **Idea:** total = n(n+1)/2 computed in 64-bit; stream the n−1 inputs accumulating `sum`
  (one pass, no array kept); answer = total − sum.
- **Correctness:** the array is a permutation of [1, n] minus one element, so
  Σarr = n(n+1)/2 − missing. Subtracting recovers `missing` exactly. No assumptions beyond
  the statement guarantees (distinctness, range, count).
- **Complexity:** O(n) time, O(1) auxiliary space, single pass, no allocation.
- **Overflow analysis:** n ≤ 10^7 ⇒ n(n+1)/2 ≤ 5·10^13 ≫ 2^31. Both the total and the
  running sum must be 64-bit; a 32-bit total overflows for n ≥ 65536 (adversarial test added).
- **Failure modes:** 32-bit accumulation; wrong token reader (buffer boundary);
  trusting `n` without checking token availability (statement guarantees it; reader fails loud).

### Proposal B — XOR fold (fallback, not implemented)

- **Idea:** missing = XOR(1..n) XOR XOR(arr). Constant space, no overflow by nature.
- **Reviewer challenge:** correct and equally O(n)/O(1), but it is the same algorithmic
  skeleton as A (single streaming fold under an associative operation with a group-inverse
  identity). Claiming "distinct algorithms" for A vs B would be weak diversity.
  Retained only as a documented fallback if A fails validation in a way repair cannot fix
  (sum-based reasoning is strictly more exposed to overflow than XOR, so B is a genuine
  safety net for that specific failure class).

### Reviewer challenges against A (and counterexamples)

1. *Overflow:* n = 10^7, missing = 1 → total ≈ 5·10^13. Any int32 accumulation wraps.
   Mitigation: `unsigned long long` throughout; verified by adversarial tests at n = 10^7.
2. *Duplicate / out-of-range input would silently produce garbage* — not possible per
   statement guarantee; no defensive cost added (documented, not silently assumed: it is
   STATEMENT_EXPLICIT).
3. *Reading cost:* naive `cin` on 10^7 tokens risks TLE in 1 s. Mitigation: fread-based
   custom tokenizer, whitespace-skipping, line-break agnostic.

## Slot 2 — Go candidate

### Proposal C — direct marking array (selected)

- **Idea:** allocate `seen := make([]byte, n+1)`; mark each input; scan 1..n for the first
  unmarked index.
- **Correctness:** pigeonhole — with n−1 distinct values in [1, n] marked, exactly one index
  in 1..n remains unmarked, and the scan returns it. Directly mirrors the problem definition,
  no algebraic identity involved.
- **Complexity:** O(n) time, O(n) auxiliary space = 10^7+1 bytes ≈ 9.5 MiB ≪ 256 MB.
- **Failure modes:** off-by-one on slice size (must be n+1, index n valid); 1-byte-per-entry
  must not be 1-bit (bit-packing adds shift/mask bugs for negligible savings here);
  allocation failure is impossible at 9.5 MiB under the memory limit.

### Proposal D — in-place sort + scan (rejected)

- **Idea:** read all n−1 values, sort, find the adjacency gap (with boundary cases for
  missing 1 or n).
- **Reviewer challenge:** O(n log n) ≈ 10^7·log(10^7) comparisons; in Go under a 1 s limit
  this is at the edge of feasibility, buys no correctness benefit, needs the full array
  resident (80 MB as int64) and has three boundary special cases — strictly dominated by C.
  Rejected at design time (this is why the proposal budget exists).

### Reviewer challenges against C

1. *Space sanity:* 9.5 MiB + Go runtime overhead ≈ 12 MiB measured budget-wise ≪ 256 MB.
   OK.
2. *Parse throughput:* 10^7 numbers ≈ 80 MB of stdin. Naive `fmt.Scanf` is far too slow.
   Mitigation: 1 MiB buffered, byte-level hand parser (no per-byte interface calls).
3. *Same-skeleton critique as A vs B:* A (sum fold) vs C (index marking) use different
  representations (algebraic identity vs direct addressing) and have disjoint failure classes
  (overflow vs bounds/allocation). This is genuine algorithmic diversity, not reformatting.

## Selection

| slot | language | proposal | distinction |
|---|---|---|---|
| solution1 | C++17 | A — Gauss sum, streaming | O(1) space, algebraic identity, overflow-exposed |
| solution2 | Go 1.22 | C — seen-array marking | O(n) space (9.5 MiB), direct addressing, bounds-exposed |

XOR fold (B) kept in this document as the documented backup for solution1.
Differential-testing oracle (independent of both): Python set-difference over the literal
problem definition for n ≤ 10^5; construction-based expected values (generator knows which
element it removed) for n > 10^5 where the Python oracle's memory cost is unreasonable.
