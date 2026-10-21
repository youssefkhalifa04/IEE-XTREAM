# solution1 — Gauss sum identity (C++17)

## Candidate identity

| field | value |
|---|---|
| candidate ID | solution1 |
| language | C++17 (`g++ -std=c++17 -O2`) |
| toolchain | gcc 13.2.0 (Docker image `gcc:13.2.0`, static libstdc++/libgcc) |
| source | `main.cpp` (SHA-256 in `manifest.json`) |
| distinction vs solution2 | algebraic identity, O(1) auxiliary space, overflow-exposed failure class |

## Algorithm

The input is a permutation of `[1, n]` with exactly one element removed. Gauss's identity
gives the answer in one streaming pass:

```
total = n·(n+1)/2          (computed in 64-bit)
sum   = Σ array elements   (streamed, nothing stored)
missing = total − sum
```

A fread-based tokenizer reads whitespace-separated integers regardless of line breaks;
no `std::cin`/`std::ios::sync_with_stdio` path is used because 10^7 tokens in 1 s is too
tight for iostreams on many judges.

## Correctness argument

Invariant of the input (STATEMENT_EXPLICIT): the array contains each element of `[1, n]`
exactly once except one missing value `m`. Hence `Σarr = n(n+1)/2 − m`, and the program
computes exactly `n(n+1)/2 − Σarr = m`. The tokenizer consumes precisely `n − 1` numeric
tokens after `n`; all arithmetic is in `unsigned long long`. For the constraint range,
`n(n+1)/2 ≤ 5·10^13 < 2^63`, so the subtraction never wraps and the result is in `[1, n]`.

## Complexity

- Time: O(n) — one pass over ~80 MB of input plus one `printf`.
- Auxiliary space: O(1) beyond a fixed 1 MiB I/O buffer.

## Overflow / precision concerns

- `n·(n+1)` ≤ ~10^14 < 2^63: safe only because `total` is computed in 64-bit. A 32-bit
  accumulator overflows for `n ≥ 65536` (covered by adversarial test `overflow_boundary_2_31`
  and every max-size test).
- No floating point is used anywhere; output is exact.

## Build / run

```bash
docker build -t iex-tmn-solution1 solutions/../solution1   # from problem dir: docker build -t iex-tmn-solution1 ./solution1
echo "5
2 3 1 5" | docker run -i --rm iex-tmn-solution1
```

## Validation status

See `reports/solution1-validation.md` and `reports/solution1-results.json`.
Local Docker validation never proves acceptance on hidden judge tests.
