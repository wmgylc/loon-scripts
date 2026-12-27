#!/usr/bin/env bash
# 部署与校验入口：运行脚本语法、插件格式与结构化日志契约检查，并校验非零用例全部通过。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

node tools/loon_cli.js
set +e
TAP_OUT="$(node --test --test-reporter=tap tests/loon_scripts.test.mjs)"
TEST_EXIT=$?
set -e
printf '%s\n' "$TAP_OUT"

TESTS_COUNT="$(printf '%s\n' "$TAP_OUT" | awk '/^# tests /{print $3}' | tail -n1)"
PASS_COUNT="$(printf '%s\n' "$TAP_OUT" | awk '/^# pass /{print $3}' | tail -n1)"
FAIL_COUNT="$(printf '%s\n' "$TAP_OUT" | awk '/^# fail /{print $3}' | tail -n1)"
SKIP_COUNT="$(printf '%s\n' "$TAP_OUT" | awk '/^# skipped /{print $3}' | tail -n1)"

if [ "$TEST_EXIT" -ne 0 ] || [ "${TESTS_COUNT:-0}" -le 0 ] || [ "${PASS_COUNT:-0}" -ne "${TESTS_COUNT:-0}" ] || [ "${FAIL_COUNT:-0}" -ne 0 ] || [ "${SKIP_COUNT:-0}" -ne 0 ]; then
  echo "Validation gate failed: exit=$TEST_EXIT tests=${TESTS_COUNT:-0} pass=${PASS_COUNT:-0} fail=${FAIL_COUNT:-0} skipped=${SKIP_COUNT:-0}" >&2
  exit 1
fi

echo "Loon scripts validated successfully."
