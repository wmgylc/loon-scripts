# Loon Scripts

个人 iOS Loon 插件与脚本仓库，通过标准 CI 门禁校验脚本语法、插件格式与运行时行为。

## 目录结构

- `plugins/`：Loon `.lpx` 插件配置
- `scripts/`：Loon `.js` 脚本源码（包含统一结构化日志 `[Tag] level=...`）
- `tests/`：基于 Node.js 22 内置测试运行器的 Loon 运行时模拟测试
- `.github/workflows/`：PR 质量门禁配置（接入 `wmgylc/ci-templates`）

## 日志规范

所有脚本在执行关键路径与异常分支时，均输出统一前缀的结构化日志，便于在 Loon 抓包日志或脚本日志中直接定位：

- `[XWebRemoveAds] level=INFO url=... removed=<n> durationMs=<ms>`
- `[XWebRemoveAds] level=ERROR url=... error=...`
- `[BiliLikeDetector] level=INFO aid=... action=... ok=... toast=...`
