# syntax=docker/dockerfile:1.29

# Hardened Wolfi/apko image. Replaces the node:24-alpine -> nginx:1.31-alpine
# chain, which ran as root with a writable root filesystem. FROMs the bases
# published by getlago/lago-packages to GHCR; they are public, so no registry
# credentials are needed to build this file.
#
# Listens on 8080, not 80: nginx runs as uid 65532 and cannot bind a
# privileged port. The chart's containerPort and the pod's /tmp emptyDir move
# with it -- see the companion lago-deploy change.
#
# nginx.main.staging.conf / nginx.staging.conf are shared with
# ./Dockerfile.staging. The `.staging` suffix is now a misnomer: both files
# describe the hardened runtime, not an environment. Renaming them is a
# follow-up, kept out of this diff so the change stays reviewable.

# BASE PIN: `:<YYYYMMDD>-r<run>@sha256:<index digest>`, an immutable
# lago-packages publish. Docker builds from the digest, so a build is
# reproducible. Renovate (getlago/lago-packages renovate/lago-bases) moves tag
# and digest together when a newer base is published; the base refresh
# rebuilds deployed tags with a newer RUNTIME_IMAGE in between.
#
# Current pins: build lago-packages b24fd68 (20261023-r69, Node 24 since
# lago-packages#33), runtime e2374ae (20261023-r68). Both ship
# ca-certificates-bundle 20260909-r3, without the eMudhra/emSign roots.
ARG BUILD_IMAGE=ghcr.io/getlago/lago-front-build:20261211-r3413@sha256:e6e0c6425c0038e3b018b92149527bedb498656a6f098682d7143a7d9b821dd5
ARG RUNTIME_IMAGE=ghcr.io/getlago/lago-front-base:20261211-r3412@sha256:36132c9b9091bea80dfa6a36e45d0dfa3682378a5a0a8dc93e838b4716a7fc68

# --- deps stage --------------------------------------------------------------
FROM ${BUILD_IMAGE} AS deps

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ ./patches/
COPY packages/configs/package.json        ./packages/configs/
COPY packages/ui/package.json             ./packages/ui/

RUN --mount=type=cache,target=/root/.local/share/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --ignore-scripts


# --- build stage -------------------------------------------------------------
FROM ${BUILD_IMAGE} AS build

WORKDIR /app
ENV NODE_OPTIONS="--max-old-space-size=4096"

COPY --from=deps /app /app
COPY . .

# Late ARGs: an APP_VERSION change invalidates only `pnpm build`.
# SENTRY_AUTH_TOKEN is a secret mount, not an ARG: ARGs leak into the image
# history.
ARG SENTRY_DSN
ARG SENTRY_ORG
ARG SENTRY_FRONT_PROJECT
ARG APP_VERSION
ENV APP_VERSION=$APP_VERSION
# `true` only in the e2e workflow: instruments the bundle for e2e coverage, which
# runs out of the default 4 GB heap.
ARG E2E_COVERAGE

RUN --mount=type=secret,id=sentry_auth_token,env=SENTRY_AUTH_TOKEN \
    if [ "$E2E_COVERAGE" = "true" ]; then export NODE_OPTIONS="--max-old-space-size=8192"; fi; \
    pnpm build


# --- runtime stage: hardened Wolfi nginx -------------------------------------
FROM ${RUNTIME_IMAGE}

WORKDIR /usr/share/nginx/html

COPY --from=build /app/dist .
COPY ./nginx/nginx.main.staging.conf /etc/nginx/nginx.conf
COPY ./nginx/nginx.staging.conf /etc/nginx/conf.d/default.conf
COPY ./nginx/gzip.conf /etc/nginx/conf.d/gzip.conf
COPY ./nginx/csp.conf.template /etc/nginx/csp.conf.template
COPY ./.env.sh ./.env.sh

# Everything nginx writes goes to the /tmp emptyDir the pod mounts: the pid
# file, the temp paths (both in nginx.main.staging.conf), and the two files
# .env.sh renders at start: env-config.js (into its cwd) and csp.conf. The
# dist stays read-only and unmounted: an emptyDir over it would mask the
# built assets. Files stay root-owned so nginx cannot rewrite them, even on
# a writable root filesystem.
USER 65532

EXPOSE 8080

# `exec` makes nginx PID 1, so it gets SIGTERM.
ENTRYPOINT ["/bin/bash", "-c", "cd /tmp && /usr/share/nginx/html/.env.sh && exec nginx -e /dev/stderr -g \"daemon off;\""]
