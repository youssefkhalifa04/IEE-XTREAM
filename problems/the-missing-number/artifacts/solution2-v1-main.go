// solution2 — The Missing Number (Go 1.22)
// Algorithm: direct marking. Allocate seen[0..n], mark every input value,
// scan 1..n and return the first unmarked index (pigeonhole: exactly one exists).
// O(n) time, O(n) auxiliary space (~9.5 MiB table at n = 1e7, limit is 256 MB).
//
// v2 performance revision: stdin is slurped once into a pre-sized buffer
// (no append doubling -> no transient 2x copies) and parsed with direct
// slice indexing. v1's per-byte closure tokenizer measured 0.98s user CPU
// at n=1e7 (see artifacts/bench-fulltime-both.txt); this revision targets
// roughly 3-4x lower parse cost to keep margin under the 1s limit.
package main

import (
	"bufio"
	"os"
	"strconv"
)

func main() {
	// Read all of stdin. Capacity 128 MiB covers the worst case (~80 MB for
	// n=1e7 numbers) without append-growth copies; pages are only committed
	// as data actually arrives, so small inputs stay cheap.
	const maxCap = 1 << 27
	buf := make([]byte, 0, maxCap)
	chunk := make([]byte, 1<<20)
	r := bufio.NewReaderSize(os.Stdin, 1<<20)
	for {
		n, err := r.Read(chunk)
		if n > 0 {
			buf = append(buf, chunk[:n]...)
		}
		if err != nil {
			break
		}
	}

	i, L := 0, len(buf)
	readUint := func() (int, bool) {
		for i < L && (buf[i] < '0' || buf[i] > '9') {
			i++
		}
		if i >= L {
			return 0, false
		}
		v := 0
		for i < L && buf[i] >= '0' && buf[i] <= '9' {
			v = v*10 + int(buf[i]-'0')
			i++
		}
		return v, true
	}

	n, ok := readUint() // first line: n (2 <= n <= 1e7)
	if !ok {
		os.Exit(1)
	}

	seen := make([]byte, n+1) // index n must be addressable
	for k := 0; k < n-1; k++ {
		v, ok := readUint()
		if !ok {
			os.Exit(1) // fewer tokens than n-1 (statement guarantees this cannot happen)
		}
		seen[v] = 1
	}

	out := bufio.NewWriterSize(os.Stdout, 16)
	defer out.Flush()
	for x := 1; x <= n; x++ {
		if seen[x] == 0 {
			out.WriteString(strconv.Itoa(x))
			out.WriteByte('\n')
			return
		}
	}
}
