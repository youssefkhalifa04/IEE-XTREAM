// solution1 — The Missing Number (C++17)
// Algorithm: Gauss sum identity. missing = n(n+1)/2 - sum(array).
// One streaming pass, O(1) auxiliary space, fread-based fast tokenizer.
// All accumulation is 64-bit: n <= 1e7 => total <= 5e13 (exceeds 2^31 for n >= 65536).
#include <cstdio>

int main() {
    static char buf[1 << 20];
    std::size_t bufLen = 0, bufPos = 0;

    auto nextChar = [&]() -> int {
        if (bufPos >= bufLen) {
            bufLen = std::fread(buf, 1, sizeof(buf), stdin);
            bufPos = 0;
            if (bufLen == 0) return -1;
        }
        return static_cast<unsigned char>(buf[bufPos++]);
    };

    // Read n (first token).
    int c;
    do {
        c = nextChar();
    } while (c != -1 && (c < '0' || c > '9'));
    if (c == -1) return 1; // malformed input (statement guarantees n >= 2)

    unsigned long long n = 0;
    while (c >= '0' && c <= '9') {
        n = n * 10 + static_cast<unsigned long long>(c - '0');
        c = nextChar();
    }

    const unsigned long long total = n * (n + 1) / 2; // 64-bit, safe up to n ~ 4e9
    unsigned long long sum = 0;
    for (unsigned long long i = 0; i + 1 < n; ++i) {
        while (c != -1 && (c < '0' || c > '9')) c = nextChar();
        if (c == -1) return 1; // fewer tokens than n-1 (statement guarantees this cannot happen)
        unsigned long long v = 0;
        while (c >= '0' && c <= '9') {
            v = v * 10 + static_cast<unsigned long long>(c - '0');
            c = nextChar();
        }
        sum += v;
    }

    std::printf("%llu\n", total - sum);
    return 0;
}
