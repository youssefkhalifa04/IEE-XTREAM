# syntax=docker/dockerfile:1
# Problem-level validation/orchestration image (AGENTS.md Phase 3-4).
# Supplies the reference oracle (Python set-difference) and the deterministic test
# generator. It is NOT a candidate runner and never executes candidate code on the host.
# Pinned: python:3.12.7-slim-bookworm (version-pinned tag; tag mutability is the
# documented caveat). Runs as non-root; no network needed at runtime.
FROM python:3.12.7-slim-bookworm

RUN useradd --uid 10001 --create-home validator \
    && mkdir -p /work \
    && chown validator:validator /work

WORKDIR /work
USER 10001:10001

# Usage (from the problem directory):
#   docker build -t iex-missing-number-validator .
#   docker run --rm --network none -v "<problem-dir>:/work:rw" iex-missing-number-validator \
#       python3 tests/tools/generate.py
