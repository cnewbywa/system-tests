#!/usr/bin/env bash
# Runs the browser tests in Playwright's own image, which has the browsers and the system libraries
# they need. The container joins the running stack's networks, where app.localtest.me and
# auth.localtest.me are the stack itself.
# usage: test-container.sh [playwright test arguments]   (IMPL=micronaut by default)
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
die() { echo "test-container: $*" >&2; exit 1; }

impl=${IMPL:-micronaut}
# The image's browsers must be the ones of the installed library.
version=$(sed -n 's/.*"@playwright\/test": "\([0-9.]*\)".*/\1/p' "$root/package.json")
[[ -n $version ]] || die "no exact @playwright/test version in package.json"
[[ -d $root/node_modules/@playwright/test ]] || die "run 'pnpm install' first"

# Only this one secret goes into the container.
if [[ -z ${KEYCLOAK_ADMIN_PASSWORD:-} ]]; then
  env_file="$root/../identity/.env"
  [[ -f $env_file ]] || die "no $env_file: start the stack with 'task up'"
  KEYCLOAK_ADMIN_PASSWORD=$(sed -n 's/^KEYCLOAK_ADMIN_PASSWORD=//p' "$env_file")
fi
export KEYCLOAK_ADMIN_PASSWORD

networks=("platform-${impl}_default" platform-identity platform-identity_mail)
args=()
for network in "${networks[@]}"; do
  docker network inspect "$network" >/dev/null 2>&1 || die "no network $network: start the stack with 'task up'"
  args+=(--network "$network")
done

# Git Bash on Windows would rewrite the container's paths.
export MSYS_NO_PATHCONV=1
if command -v cygpath >/dev/null; then root=$(cygpath -m "$root"); fi

exec docker run --rm --init --ipc=host --user "$(id -u):$(id -g)" "${args[@]}" \
  -e HOME=/tmp -e CI -e KEYCLOAK_ADMIN_PASSWORD -e MAILPIT_URL=http://mailpit:8025 \
  -v "$root:/work" -w /work "mcr.microsoft.com/playwright:v$version-noble" \
  node_modules/.bin/playwright test "$@"
