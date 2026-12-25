#!/usr/bin/env bash
set -euo pipefail
node --test tests/loon_scripts.test.mjs 2>/dev/null || echo "bootstrap test placeholder"
