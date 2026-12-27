# Loon Scripts

个人 iOS Loon 插件与脚本仓库，通过标准 CI 门禁校验脚本语法、插件格式与运行时行为。

## 目录结构

- `plugins/`：Loon `.lpx` 插件配置
- `scripts/`：Loon `.js` 脚本源码（包含统一结构化日志 `[Tag] level=...`）
- `tests/`：基于 Node.js 22 内置测试运行器的 Loon 运行时模拟测试
- `tools/`：Loon 资源校验 CLI（`loon_cli.js`）与统一校验门禁脚本（`validate_gate.mjs`）
- `.github/workflows/`：PR 质量门禁配置（接入 `wmgylc/ci-templates`）

## 部署边界

- 本仓库只包含 Loon 插件配置与脚本，没有网关侧需要构建或常驻运行的服务；合并到 `main` 后，Loon 通过 `raw.githubusercontent.com` 按插件中锁定的提交 SHA 直接读取脚本内容，仓库同步本身即完成发布。
- 根目录 `deploy.sh` 是符合 `git-deploy-gateway` 规范的安全空操作入口：仅打印说明后成功退出，不依赖 Node.js，也不在部署阶段执行校验。
- 脚本语法、插件格式、运行时行为与结构化日志契约统一由 `.github/workflows/ci-gate.yml` 的 PR Quality Gate（Node.js 22）负责：`test_command` 执行 `node tools/validate_gate.mjs`，依次运行 `node tools/loon_cli.js` 与 `node --test tests/loon_scripts.test.mjs`，并严格断言 `tests > 0`、`pass == tests`、`fail == 0`、`skipped == 0`，任一不满足即非零退出。CI 是唯一验证入口，合并前必须通过该门禁。

## 日志规范

所有脚本在执行关键路径与异常分支时，均输出统一前缀的结构化日志，便于在 Loon 抓包日志或脚本日志中直接定位：

- `[XWebRemoveAds] level=INFO url=... removed=<n> durationMs=<ms>`
- `[XWebRemoveAds] level=ERROR url=... error=...`
- `[BiliLikeDetector] level=INFO aid=... action=... ok=... toast=...`
