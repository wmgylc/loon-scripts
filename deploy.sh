#!/usr/bin/env bash
# 部署与校验入口：运行脚本语法、插件格式与结构化日志契约检查。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

node scripts/loon_cli.mjs
node --test tests/loon_scripts.test.mjs
echo "Loon scripts validated successfully."
