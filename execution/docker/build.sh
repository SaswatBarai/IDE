#!/usr/bin/env sh
# Build the sandbox images referenced by the execution service (EXEC_IMAGE_*).
set -eu
cd "$(dirname "$0")"
docker build -t ide-exec-python:1 python
docker build -t ide-exec-node:1   node
docker build -t ide-exec-gcc:1    gcc
docker build -t ide-exec-java:1   java
