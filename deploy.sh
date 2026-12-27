#!/usr/bin/env bash
# 部署入口：loon-scripts 仅包含 Loon 插件与脚本，通过 GitHub raw 按提交 SHA 直接分发，
# 没有网关侧需要构建、同步或重启的服务，因此这里只输出说明并安全成功退出。
# 脚本语法、插件格式、运行时行为与日志契约由 PR Quality Gate（Node.js 22）校验，不在此重复执行。
set -euo pipefail

printf '%s\n' '[deploy] no gateway-side deployment action configured for loon-scripts; Loon plugins and scripts are distributed directly from the pinned commit via raw.githubusercontent.com, and validation is handled by the PR Quality Gate CI job'
exit 0
