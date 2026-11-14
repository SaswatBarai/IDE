# Build the sandbox images referenced by the execution service (EXEC_IMAGE_*).
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
docker build -t ide-exec-python:1 python; if (-not $?) { exit 1 }
docker build -t ide-exec-node:1 node;     if (-not $?) { exit 1 }
docker build -t ide-exec-gcc:1 gcc;       if (-not $?) { exit 1 }
docker build -t ide-exec-java:1 java;     if (-not $?) { exit 1 }
