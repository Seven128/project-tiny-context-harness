# Tiny Context

Tiny Context 是一个轻量、仓库原生的 Coding Agent 上下文胶水层：提供**持久项目记忆**（`project_context/**`）、**极薄常驻启动契约**（`AGENTS.md`，约 500 tokens）、**L1 渐进式发现**，以及 **5 个按需安装的全流程研发 Skill**。

当前源码版本 **0.13.1**，配置 schema **5**（schema 4 需显式执行 `upgrade`）。延伸阅读：[英文 README](README.md) · [产品规格](PROJECT_SPEC.md) · [设计原则](docs/DESIGN_PRINCIPLES.md) · [多宿主接入](docs/agent-surface-recipes.md) · [设计资源指南](docs/design-resources.md) · [迁移说明](packages/ty-context/migrations/README.md)。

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

## 5 个可选通用研发流程 Skill（按需安装）

包内随附 5 个按 L2/L3 渐进拆分的通用 Skill，覆盖从调研到交付的完整研发链，且全部为可选安装、不强绑流程门禁：

- **`solution-research`（方案调研）**：问题定义核查、第一性原理根因、先澄清再比 3 版实质差异方案、历史溯源/跨领域/反证推演与 5 维完整成本核算。
- **`design-resource`（UI/UX 设计与设计资源）**：仓库原生本地交互稿（默认带轻量批注浮层）、目标推理/视觉症状反查/配色架构/模式/动效精华、改动增量摘要、共享组件连续性、按范围采用，Stitch 降级为可选适配器。
- **`durable-goal`（前期方案与持久化准备）**：建唯一索引/完整要求/唯一可实施技术方案（含存量改造对照表）后停在待实施确认点；严格方案修改授权边界与真实产品歧义提问跳过机制。
- **`handoff`（方案整理与跨对话交接）**：区分“调研/设计定案增量落方案”与“日常切对话保存进度+有限清理（真删已完成计划段）”，生成可复制续作提示词（含宿主模式参考如 Antigravity `/goal` / `/swarm`）。
- **`development-execution`（通用开发执行）**：代码→主动拉起本地服务与目标运行态验证→真实环境升级三阶闭环、按症状选最小区分证据、模块/批量纪律与工程/运行时验证红线。

```sh
npx --no-install ty-context skill list [--target .agents/skills] [--json]
npx --no-install ty-context skill install solution-research durable-goal handoff [--target .agents/skills]
npx --no-install ty-context skill install --all [--target .agents/skills] [--dry-run]
npx --no-install ty-context skill update [--target .agents/skills] [--dry-run]
```

默认安装到 `<harness-root>/skills`，安装时写出 `.ty-context-skill.json` 来源元数据以区分 `managed` / `managed-modified` / `unmanaged` 状态；已存在同名目录默认拒绝覆盖（需显式 `--overwrite`）。已安装的 Skill 归项目所有，`init`、`sync`、`upgrade` 均不会自动安装或覆盖它们。项目专属路径、工具链与定制约束统一放在 `<skill>/local/`（如 `local/adapter.md`）：执行 `ty-context skill update` 时对未受管目录（`unmanaged`）与被改过的受管目录（`managed-modified`）均默认 fail-closed 保护，仅安全刷新干净的 `managed` Skill（或显式 `--overwrite` 刷新 `managed-modified`），并严格保留 `<skill>/local/**` 原样不动。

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
