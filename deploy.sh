#!/usr/bin/env bash
# 部署入口：loon-scripts 仅包含 Loon 插件与脚本，通过 GitHub raw 按提交 SHA 直接分发，
# 没有网关侧需要构建、同步或重启的服务；网关容器也没有 Node.js，因此这里只输出说明并安全成功退出。
# 原发布前校验已等价迁入确定性 CI：PR Quality Gate 的 test_command 执行 node tools/validate_gate.mjs，
# 由它运行 node tools/loon_cli.js 与 node --test tests/loon_scripts.test.mjs，并严格断言
# tests>0、pass==tests、fail==0、skipped==0；本入口不重复执行校验。
set -euo pipefail

printf '%s\n' '[deploy] no gateway-side deployment action configured for loon-scripts; Loon plugins and scripts are distributed directly from the pinned commit via raw.githubusercontent.com, and validation is handled by the PR Quality Gate CI job'
exit 0
