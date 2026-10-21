# syntax=docker/dockerfile:1
# solution2 (Go): pinned builder golang:1.22.4-alpine3.19 (version-pinned tags).
# Caveat: version tags are mutable upstream; digest pinning was not possible offline.
# CGO disabled -> fully static binary; runtime is debian:bookworm-slim (floating stable
# alias, documented caveat) only to provide GNU time for benchmark MaxRSS measurements.
FROM golang:1.22.4-alpine3.19 AS build
WORKDIR /src
COPY main.go .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/solve main.go

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends time \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /out/solve /app/solve
USER 65534:65534
ENTRYPOINT ["/app/solve"]
