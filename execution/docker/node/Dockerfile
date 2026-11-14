# JavaScript (Node.js) runtime sandbox image.
FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    LANG=C.UTF-8

# npm/corepack are not needed to run a single file; remove them to shrink the surface.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
 && groupadd --gid 10001 runner \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin runner

WORKDIR /workspace
USER 10001:10001
