# Java (javac + java) compile + run sandbox image.
#
# JVM flags are passed explicitly by the execution service (heap, stack, GC).
# Do NOT set JAVA_TOOL_OPTIONS here: the JVM echoes "Picked up JAVA_TOOL_OPTIONS"
# to stderr on every javac/java invocation, polluting user-visible output.
# Container awareness (-XX:+UseContainerSupport) is on by default in JDK 21.
FROM eclipse-temurin:21-jdk-noble

ENV LANG=C.UTF-8

RUN groupadd --gid 10001 runner \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin runner

WORKDIR /workspace
USER 10001:10001
