# syntax=docker/dockerfile:1
# solution1 (C++): pinned builder gcc:13.2.0 (Debian bookworm base, version-pinned tag).
# Caveat: version tags are mutable upstream; digest pinning was not possible offline.
# Runtime: debian:bookworm-slim + GNU time (for benchmark MaxRSS). bookworm-slim is a
# floating Debian stable alias — documented floating-tag caveat. libstdc++/libgcc are
# linked statically into the binary so the runtime libstdc++ version cannot mismatch
# (bookworm ships GCC 12's libstdc++, the binary is built with GCC 13).
FROM gcc:13.2.0 AS build
WORKDIR /src
COPY main.cpp .
RUN mkdir -p /out \
    && g++ -std=c++17 -O2 -Wall -Wextra -static-libgcc -static-libstdc++ -o /out/solve main.cpp

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends time \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /out/solve /app/solve
USER 65534:65534
ENTRYPOINT ["/app/solve"]
