# solution2 — Direct marking array (Go 1.22)

## Candidate identity

| field | value |
| --- | --- |
| candidate ID | solution2 |
| language | Go 1.22 (`CGO_ENABLED=0 go build`, static binary) |
| toolchain | golang 1.22.4 (Docker image `golang:1.22.4-alpine3.19`) |
| source | `main.go` (SHA-256 in `manifest.json`) |
| distinction vs solution1 | direct addressing data structure, O(n) auxiliary space (≈9.5 MiB), bounds/allocation-exposed failure class — no algebraic identity involved |

## Algorithm

```
slurp all stdin into one pre-sized buffer (128 MiB cap, no append doubling)
seen := make([]byte, n+1)          // direct-address table over [1, n]
for each of the n−1 inputs v: seen[v] = 1
scan x = 1..n: first x with seen[x] == 0 is the answer
```

**v2 performance revision (2026-10-20):** v1 (preserved at `artifacts/solution2-v1-main.go`) parsed with a per-byte closure tokenizer and measured 0.98 s user CPU at n=10⁷ — too close to the 1 s limit. v2 reads stdin once into a pre-sized buffer and parses with direct slice indexing (single allocation, no per-byte function calls). Input parsing accepts any whitespace-separated tokens regardless of line breaks; `fmt.Scanf` was rejected outright as far too slow for 10^7 tokens.

## Correctness argument

The `n − 1` inputs are distinct elements of `[1, n]` (STATEMENT_EXPLICIT), so the marking loop sets exactly `n − 1` distinct table entries. By pigeonhole, exactly one index in `[1, n]` stays unmarked; the scan returns it. This mirrors the problem definition directly — no summation identity, hence completely disjoint failure modes from solution1 (which can silently pass or fail through overflow rather than bounds errors).

## Complexity

- Time: O(n) — one marking pass + one scan, both linear.
- Auxiliary space: O(n) — `n+1` bytes ≤ 10^7+1 ≈ 9.5 MiB, far below the 256 MB limit.

## Failure modes considered

- Off-by-one: table must be `n+1` bytes (index `n` must be addressable).
- 1-bit packing rejected: shift/mask bugs for negligible gain at this scale.
- stdin buffer: 128 MiB reserved capacity, but pages commit only as data arrives; worst case (~80 MB input at n=10⁷) plus the 9.5 MiB table stays far below the 256 MB limit.
- `make` failure panics loudly rather than returning a wrong answer.

## Build / run

```bash
docker build -t iex-tmn-solution2 ./solution2
echo "5
2 3 1 5" | docker run -i --rm iex-tmn-solution2
```

## Validation status

See `reports/solution2-validation.md` and `reports/solution2-results.json`. Local Docker validation never proves acceptance on hidden judge tests.