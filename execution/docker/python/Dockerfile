# Python runtime sandbox image. Containers run with --user 10001:10001,
# --read-only, --network none (see execution-service DockerSandbox).
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    LANG=C.UTF-8

# Unprivileged user matching EXEC_DOCKER_USER; no shell login, no home contents.
RUN groupadd --gid 10001 runner \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin runner \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
USER 10001:10001
