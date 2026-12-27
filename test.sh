#!/usr/bin/env bash
# 校验入口：与 CI 的 PR Quality Gate 保持一致，统一交由严格门禁脚本执行。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

node tools/validate_gate.mjs
