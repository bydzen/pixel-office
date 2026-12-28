#!/usr/bin/env bash
# Installs the pixel office for the current user. Never needs sudo.
# Run ./install.sh --help for the options.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
fail() { echo "$1" >&2; exit 1; }

command -v node >/dev/null || fail 'Node.js 20 or newer is needed: https://nodejs.org'
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || fail "Node.js 20 or newer is needed, this is $(node -v)."
command -v claude >/dev/null || echo 'Note: Claude Code was not found. The office stays quiet until you install it.'

if [ "${1:-}" = --uninstall ]; then shift; exec node src/setup.mjs uninstall "$@"; fi
exec node src/setup.mjs install "$@"
