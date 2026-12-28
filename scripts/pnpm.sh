#!/bin/sh
set -eu
PROJECT_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
exec node "$PROJECT_ROOT/.tools/pnpm/node_modules/pnpm/bin/pnpm.cjs" "$@"
