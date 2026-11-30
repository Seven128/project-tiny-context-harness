# Tiny Context

Tiny Context 是一个轻量、仓库原生的 Coding Agent 上下文胶水层：专注提供**持久项目记忆**（`project_context/**`）、**极薄常驻启动契约**（`AGENTS.md`，约 500 tokens）与 **L1 渐进式发现**，不向业务仓库捆绑研发流程或角色 Skill。

当前源码版本 **0.14.0**，配置 schema **5**（schema 4 需显式执行 `upgrade`）。延伸阅读：[英文 README](README.md) · [产品规格](PROJECT_SPEC.md) · [设计原则](docs/DESIGN_PRINCIPLES.md) · [多宿主接入](docs/agent-surface-recipes.md) · [设计资源指南](docs/design-resources.md) · [迁移说明](packages/ty-context/migrations/README.md)。

## 快速开始

需要 Node.js 24+。安装所需版本后执行：

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
```

默认仅创建 **4 个文件**：`AGENTS.md`、`.agent/config.yaml`、`project_context/global.md`、`project_context/context.toml`。不自动安装架构文档、Area、设计系统、Skill、Hook、Makefile 或 CI。已有仓库追加 `--adopt`；指定宿主目录（如 Antigravity 的 `.agents`，或 `.codex`/`.claude`/`.cursor`）传 `--harness-folder <path>`。

## 四层渐进式加载（L0 → L3）

- **L0 常驻契约（`AGENTS.md` 托管块，~500 tokens）**：只保留最核心的 Context 读写契约、第一性原理与证据客观校准、授权与诚实边界，几乎不变。
- **L1 轻量路由地图（`context.toml` 中的 `summary`、`owns`、`areas`）**：只写粗粒度职责范围与目录前缀，仅模块拓扑变化时更新。
- **L2 单点 Owner（`project_context/**/*.md`）**：按需加载，保存已拍板的目标、非目标、边界、决策理由与入口。
- **L3 外部权威源（代码、测试、`ty-context-controlling-source` 声明的设计原型/规范）**：日常迭代高频变化，按需读取。

```sh
npx --no-install ty-context context list --default [--json]
npx --no-install ty-context context list --index [--json]
npx --no-install ty-context context for src/payments/refund.ts [--query "recovery"] [--with-defaults] [--json]
npx --no-install ty-context context inspect project_context/global.md
```

CLI 可选，无 CLI 时直接读取 `project_context/global.md` 与 `project_context/context.toml` 即可；解析失败视为不完整而非空集。

## 配套工作流 Skill（已在 0.14.0 解耦拆出）

Tiny Context 专注仓库级记忆胶水层（`AGENTS.md` 托管块 + `project_context/**` + `context.toml` + `validate-context`/`doctor`）。跨项目复用的 5 套通用研发流程 Skill（`solution-research`、`design-resource`、`durable-goal`、`development-execution`、`handoff`）已从 `0.14.0` 起拆出至独立的全局只读插件 **`project-workflow-skills`**，按需在用户全局安装一次即可跨项目复用，业务仓库只保留极薄的 `.agents/workflow/<skill>.md` 适配文件。

- `ty-context skill` 在 `0.14.0` 已退役（调用会明确报错并指引至 `project-workflow-skills`）。
- 既有 `0.13.x` 消费仓升至 `0.14.0` 为 `sync-only`，`init`、`sync`、`upgrade` **绝不自动删除**仓库中任何已有 Skill 目录。

## 维护、校验与预算告警

```sh
npx --no-install ty-context context create --path project_context/payments.md --role domain
npx --no-install ty-context context register --path project_context/payments.md --role domain --summary "支付边界" --owns "src/payments/**" [--apply]
npx --no-install ty-context context move --from project_context/payments.md --to project_context/billing.md [--apply]
npx --no-install ty-context context transaction status|complete|rollback
npx --no-install ty-context sync
npx --no-install ty-context validate-context
npx --no-install ty-context doctor [--strict] [--context-file-soft-budget <bytes>] [--context-total-soft-budget <bytes>]
```

- `create` 生成未登记 TODO 草稿；`register` / `move` 默认预览，`--apply` 经 CAS 与可恢复事务（`context-mutation-journal-v3`，恢复兼容 `context-mutation-journal-v2`，无法识别的 `pre-v2` 记录需用匹配版本人工恢复）落盘，无 `--force` 绕过。
- `sync` 仅刷新 `AGENTS.md` 托管块，保留用户正文，不静默迁移旧 schema。
- `validate-context` 检查 manifest、路径与 `owns` 安全、Unicode/大小写冲突、front-matter 一致性以及 `<!-- ty-context-controlling-source ... -->` 本地 UTF-8 依赖。
- `doctor` 提供默认上下文软预算提醒（默认单文件 **6 KB**、总默认集 **16 KB** 及估算 Token），并报告 `AGENTS.override.md`、`GEMINI.md` 并存及 `AGENTS.md` 超过 24,000 字节等可观察条件。

## Schema-4 升级与源码验证

```sh
npx --no-install ty-context upgrade --check
npx --no-install ty-context upgrade --sessions-stopped
```

自动升级支持固定 schema-4（`0.11.0`）基准，未决旧事务须先用兼容的 `0.11.0` CLI 收尾。临时导出见 `ty-context export-context --help`。

源码验证：`npm ci`、`npm run build --workspace project-tiny-context-harness`、`npm test`、`node packages/ty-context/dist/cli.js package sync-source`、`node packages/ty-context/dist/cli.js package check-source`。
