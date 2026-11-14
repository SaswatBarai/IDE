# C (gcc) and C++ (g++) compile + run sandbox image.
FROM gcc:14-bookworm

ENV LANG=C.UTF-8

RUN groupadd --gid 10001 runner \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin runner

WORKDIR /workspace
USER 10001:10001
