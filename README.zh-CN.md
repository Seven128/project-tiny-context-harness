<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/hero-light.svg" />
  <img alt="Tiny Context — 留住持久项目记忆，砍掉多余流程仪式" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/hero-dark.svg" width="100%" />
</picture>

<br />

[![npm version](https://img.shields.io/npm/v/project-tiny-context-harness?style=flat-square&color=10b981&label=npm)](https://www.npmjs.com/package/project-tiny-context-harness)
[![Package CI](https://img.shields.io/github/actions/workflow/status/Seven128/project-tiny-context-harness/package.yml?branch=main&style=flat-square&label=CI)](https://github.com/Seven128/project-tiny-context-harness/actions/workflows/package.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Seven128/project-tiny-context-harness/badge)](https://scorecard.dev/viewer/?uri=github.com/Seven128/project-tiny-context-harness)
[![Node.js >=24](https://img.shields.io/node/v/project-tiny-context-harness?style=flat-square&color=38bdf8)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/github/license/Seven128/project-tiny-context-harness?style=flat-square&color=6366f1)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/Seven128/project-tiny-context-harness?style=flat-square&color=f59e0b)](https://github.com/Seven128/project-tiny-context-harness/stargazers)

<p>
  <a href="#30-秒快速开始">快速开始</a> ·
  <a href="#核心机制四层渐进式加载l0--l3">工作原理</a> ·
  <a href="#零安装直接看真实示例">真实示例</a> ·
  <a href="#与其他方案的区别">方案对比</a> ·
  <a href="#文档导航">文档导航</a> ·
  <a href="README.md">English README</a>
</p>

</div>

---

## 为什么需要 Tiny Context？

Coding Agent 在单次长对话里很强，但一开新会话，几乎总会撞上三个经典痛点：

- **`AGENTS.md` / `CLAUDE.md` 越写越肿**：把架构、模块规则、踩坑记录全塞进一个入口文件，不仅每次启动白白烧掉大量 Token，还容易撞上宿主截断上限（如 24 KB）。
- **新会话反复失忆**：每次重开对话，Agent 又重新猜一遍非目标、模块边界、已拍板的技术取舍和正确的测试命令。
- **多工具规则立刻漂移**：团队里同时用 Claude Code、Codex、Cursor、Antigravity，规则散落在 `.cursor/rules`、`CLAUDE.md`、`GEMINI.md` 里，改一处忘三处。

**Tiny Context** 用四条环环相扣的机制解决这些问题——全部落为仓库里最朴素的 Markdown + TOML，**无向量库、无后台常驻进程、无 LLM 调用、无流程绑定**：

- **内容职责收窄**：只收当前项目研发各阶段拍板后的代码外耐久事实（目标、非目标、选型理由、设计原型入口、模块边界、测试入口——不收个人跨项目笔记和任务进度），文档数天然收敛，可低成本完整枚举模块归属。
- **渐进式按需读写（L0 → L3）**：约 500 tokens 的 `AGENTS.md` 启动契约 + `context.toml` 的 `owns` 目录前缀确定性路由，改哪块代码只加载对应归属文档，改完还能用 `--git-diff` 反查该更新哪一份。
- **显式体积与结构约束**：`doctor` 盯住常驻与默认集软预算（单文件 6 KB、默认总集 16 KB、`AGENTS.md` 24 KB 截断告警），`validate-context` 查断链、冲突与设计源指针，防止用久膨胀。
- **轻量且工具中立**：默认仅 4 个纯文本 Git 文件、CLI 可选，跨 **Claude Code、Codex、Cursor、Antigravity、Gemini CLI、OpenCode、Cline、Roo** 通用；用任何 IDE 甚至拿 Obsidian 打开编辑 `project_context/` 都可以。

<div align="center">
  <img src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/demo-terminal.gif" alt="Tiny Context v0.14.0 命令行演示：init、context list --index、context for、doctor" width="840" />
</div>

---

## 30 秒快速开始

需要 **Node.js 24+**。安装为开发依赖并初始化：

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
```

默认 `init` **只生成 4 个干净文件**——绝不往业务仓库里强塞 Skill、Hook、Makefile、CI 或重型研发流程：

```text
.agent/config.yaml            # Harness 元数据（schema 5）
AGENTS.md                     # 约 505 tokens 常驻启动契约（2,021 字节）
project_context/context.toml  # 可选 L1 路由地图（areas、summary、owns）
project_context/global.md     # 项目目标、非目标与核心入口
```

### 适配已有仓库与不同 Agent 宿主

```sh
# 接入已有仓库
npx --no-install ty-context init --adopt

# 可选：指定 config.yaml 所在目录（项目记忆始终共用 project_context/**，绝不分裂）
npx --no-install ty-context init --harness-folder .agents    # Antigravity (AGY)
npx --no-install ty-context init --harness-folder .claude    # Claude Code
npx --no-install ty-context init --harness-folder .codex     # Codex
npx --no-install ty-context init --harness-folder .cursor    # Cursor
npx --no-install ty-context init --harness-folder .gemini    # Gemini CLI
npx --no-install ty-context init --harness-folder .opencode  # OpenCode / Cline / Roo
```

### 非 Node 仓库，或不想往 `package.json` 加依赖？

Tiny Context **本质上是零依赖的 Git 纯文本协议，CLI 只是可选的工程护栏**——Python / Go / Rust / Java 仓库完全不需要为此建 `package.json`：

- **零安装离线使用**：直接在仓库放 `AGENTS.md`、`project_context/global.md`、`project_context/context.toml`，任何 Coding Agent 都能直接读取。
- **按需临时校验（不污染仓库依赖）**：需要跑结构检查、Token 软预算巡检或按 `git diff` 查受影响文档时，直接用 `npx` 单次运行：

```sh
npx --yes project-tiny-context-harness validate-context
npx --yes project-tiny-context-harness doctor
npx --yes project-tiny-context-harness context for --git-diff
```

> **立刻验证体感**：往 `project_context/global.md` 写 5–10 行真实目标、禁区和验证命令，新开一个 Agent 对话发这句：
>
> ```text
> 先读取 AGENTS.md 和 project_context/**，在提任何代码改动前，先总结本项目的目标、非目标、边界与验证命令。
> ```

---

## 核心机制：四层渐进式加载（L0 → L3）

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-light.svg" />
  <img alt="Tiny Context L0 到 L3 四层渐进式加载架构图" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" width="100%" />
</picture>
</div>

| 层级 | 载体 | 成本与变化频率 | 职责 |
| --- | --- | --- | --- |
| **L0** | `AGENTS.md` 托管块 | ~500 tokens · 几乎不变 | Context 读写契约、第一性原理与证据客观校准、授权与诚实边界 |
| **L1** | `project_context/context.toml` | 极薄地图 · 仅模块拓扑变化时更新 | 通过 `areas`、`summary`、`owns` 实现确定性路径路由 |
| **L2** | `project_context/**/*.md` | 命中才加载 · 拍板决策时更新 | 项目目标、非目标、边界、决策理由与可复现验证入口 |
| **L3** | 代码、测试与权威设计源 | 按需读取 · 每次迭代都在变 | 精确实现值、接口规范与 `ty-context-controlling-source` 声明的设计原型 |

### 确定性发现（CLI 可选，离线直接可读）

以下是本仓库实测的真实 CLI 输出：

```sh
$ npx --no-install ty-context context list --index
Default Context (3 files, 5619 bytes, ~1405 tokens):
  project_context/architecture.md [default_file] (~516t)
  project_context/areas/harness-package.md [default_area; root=packages/ty-context] (~467t) — Package CLI scope, schema-5 maintenance boundaries, and distribution ownership
  project_context/global.md [core] (~423t)
On-demand Context (7 files):
  project_context/areas/harness-package/contracts/package-managed-surfaces.md [contract; owns=.agents/ty-context-managed/**,packages/ty-context/source-mappings.yaml,+5] (~558t) — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
  ...
```

当 Agent 准备修改 `packages/ty-context/src/lib/init.ts` 时，路径路由精准命中 **仅 2 份归属文档（约 1,025 tokens / 全库 4,296 tokens，仅加载 24%）**：

```sh
$ npx --no-install ty-context context for packages/ty-context/src/lib/init.ts
Matched Context owners (2):
  project_context/areas/harness-package/contracts/package-managed-surfaces.md [on-demand; owns:packages/ty-context/src/lib/init.ts] (~558t) — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
  project_context/areas/harness-package.md [default; area_root:packages/ty-context] (~467t) — Package CLI scope, schema-5 maintenance boundaries, and distribution ownership
```

所有查询命令均支持 `--json`。提交代码或提 PR 前，也可以直接按 `git diff` 反查本次改动命中的 Context Owner，提醒核对边界文档是否需要同步更新：

```sh
npx --no-install ty-context context for --git-diff        # 工作区 + 未跟踪变更
npx --no-install ty-context context for --staged          # 仅已暂存变更（适合 pre-commit）
npx --no-install ty-context context for --base main       # 相对基准分支的改动（适合 CI / PR）
```

不装 CLI 时，Agent 和人类也能直接阅读 `project_context/global.md` 与 `project_context/context.toml`。清单非法时返回非零退出码，解析失败一律视为不完整而非空集。

### 极简 `project_context/context.toml` 示例

```toml
default_files = ["project_context/architecture.md"]

[[areas]]
id = "payments"
root = "src/payments"
context = "project_context/areas/payments.md"
kind = "service"
summary = "支付生命周期、账本边界与渠道约束"

[[context]]
path = "project_context/areas/payments/recovery.md"
role = "domain"
read_policy = "on-demand"
summary = "幂等键、Webhook 重试上限与清算恢复规则"
owns = ["src/payments/recovery/**", "src/payments/webhooks/**"]
triggers = ["payment recovery"]
```

`summary` 只写**职责范围**（不抄易变细节），`owns` 绑定**目录/模块前缀**，日常改代码几乎不需要维护 L1 元数据。小项目（几篇文档远低于 16 KB 默认预算）直接放默认集一次读完即可，没必要硬拆徒增工具调用；等模块文档增长后再拆成 `on-demand` + `owns`，而海量企业 Wiki 与开放式检索则交给 RAG/代码检索互补（详见 [设计原则与 FAQ](docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)）。

---

## 零安装直接看真实示例

- **本仓库自身实战**：[AGENTS.md](AGENTS.md) · [project_context/global.md](project_context/global.md) · [project_context/context.toml](project_context/context.toml)
- **独立最小示例仓**：[examples/minimal-context-sample/](examples/minimal-context-sample/) — 一个“只建议标签、绝不自动修改 GitHub 标签”的小服务示例（[完整演练说明](docs/examples/fresh-agent-recovery.md)）。

---

## 与其他方案的区别

| 常见做法 | 它的核心职责 | Tiny Context 如何配合 / 互补 |
| --- | --- | --- |
| **只写一个 `AGENTS.md`** | 启动指令与硬规则 | 把 `AGENTS.md` 压在 ~500 tokens，把持久项目事实拆入可路由、单点负责的 `project_context/**`。 |
| **各家宿主规则**（`CLAUDE.md`、`.cursor/rules`、`GEMINI.md`） | 绑定单一工具的偏好设置 | 用一份工具中立的 Git 纯文本记忆打底，宿主入口只放薄指针，避免多份规则漂移。 |
| **Spec / 研发流程框架** | 阶段计划、角色分工、任务流转 | 互补。Tiny Context 只保存已拍板的持久事实，绝不接管任务进度、角色仪式或流程门禁。 |
| **代码检索 / LSP / RAG / MCP 记忆** | 符号检索、外部文档、运行时索引 | 互补。Tiny Context 专注代码本身读不出来的人类意图、非目标与“别碰这里”边界，零基础设施、离线可读。 |
| **个人知识库（Obsidian、Notion）** | 跨项目笔记、调研资料、发散双链 | 互补。人类编辑和跨项目沉淀体验极好（甚至可以直接拿 Obsidian 打开 `project_context/` 写文档），但天生鼓励囤积，缺少单仓范围收敛、`owns` 确定性路由、软体积约束和跨工具 CI 校验。 |

更多对比与常见疑问见 [方案对比](docs/comparison.md) 与 [FAQ](docs/faq.md)。

### 我们刻意**不做**什么

- **不做重型工作流或角色引擎**：不强塞阶段门禁、任务树或角色 Skill（跨项目复用的研发流程 Skill 已独立拆至可选配套仓库 [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills)）。
- **不引入数据库或后台进程**：仅 4 个轻量纯 JS 解析依赖，读记忆零网络请求、零外部服务。
- **不替代测试、CI 或人工评审**：`validate-context` 与 `doctor` 只检查结构可恢复性，不证明事实正确、模型服从或提速倍数（详见[评测与证据边界](docs/benchmarking.md)）。

---

## 安全维护、结构校验与预算巡检

```sh
# 创建、登记、安全移动 Context 文件（默认预览，加 --apply 落盘）
npx --no-install ty-context context create --path project_context/payments.md --role domain
npx --no-install ty-context context register --path project_context/payments.md --role domain --summary "支付边界" --owns "src/payments/**" [--apply]
npx --no-install ty-context context move --from project_context/payments.md --to project_context/billing.md [--apply]
npx --no-install ty-context context transaction status|complete|rollback

# 仅刷新 AGENTS.md 托管块，完整保留你的正文
npx --no-install ty-context sync

# 结构校验与默认集 Token 软预算检查
npx --no-install ty-context validate-context
npx --no-install ty-context doctor [--strict] [--context-file-soft-budget <bytes>] [--context-total-soft-budget <bytes>]
```

- **可恢复事务落盘**：`register` / `move` 默认 dry-run；`--apply` 经路径安全检查、CAS 字节校验、无损 manifest 补丁与可恢复事务日志（`context-mutation-journal-v3`，恢复兼容 `context-mutation-journal-v2`，无法识别的 `pre-v2` 记录需用匹配版本人工恢复，无 `--force` 绕过）落盘。
- **结构校验（`validate-context`）**：校验 manifest、路径与 `owns` 安全、Unicode NFC / 大小写冲突、符号链接边界、front-matter 一致性以及 `<!-- ty-context-controlling-source ... -->` 本地 UTF-8 依赖。
- **预算与遮蔽告警（`doctor`）**：提供默认上下文软预算提醒（单文件 **6 KB**、总默认集 **16 KB** 及估算 Token），并提示 `AGENTS.md` 超过 24,000 字节、`AGENTS.override.md` 或 `GEMINI.md` 并存风险。

---

## 文档导航

| 主题 | 文档 |
| --- | --- |
| 多宿主接入（Antigravity / Claude Code / Codex / Cursor / Gemini CLI / OpenCode） | [多宿主接入指南](docs/agent-surface-recipes.md) |
| 已有仓库增量接入 | [已有仓库接入指南](docs/adopt-existing-repo.md) |
| 方案对比与常见问答 | [方案对比](docs/comparison.md) · [FAQ](docs/faq.md) |
| 产品规格与设计演进原则 | [产品规格](PROJECT_SPEC.md) · [设计原则](docs/DESIGN_PRINCIPLES.md) |
| 声明设计原型权威源 | [设计资源指南](docs/design-resources.md) |
| 评测与证据边界 | [评测边界说明](docs/benchmarking.md) |
| 更新日志与版本迁移 | [更新日志](CHANGELOG.md) · [迁移说明](packages/ty-context/migrations/README.md) |
| 可选配套全局工作流插件 | [project-workflow-skills](https://github.com/Seven128/project-workflow-skills) |

---

<details>
<summary><strong>从 0.13.x / Schema-4 升级、临时导出与源码验证</strong></summary>

<br />

当前源码版本 **0.14.1**，配置 schema **5**（schema 4 需显式执行 `upgrade`）。

### 从 0.13.x 升级（配套工作流 Skill 已解耦拆出）

自 `0.14.0` 起，跨项目复用的 5 套研发流程 Skill（`solution-research`、`design-resource`、`durable-goal`、`development-execution`、`handoff`）已拆出至独立全局插件 [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills)，业务仓仅保留仓库级记忆与可选薄适配 `.agents/workflow/<skill>.md`。

- `ty-context skill` 在 `0.14.0` 已退役（调用会明确报错并给出迁移指引）。
- 既有 `0.13.x` 消费仓升至 `0.14.0` 为 `sync-only`，`init`、`sync`、`upgrade` **绝不自动删除**仓库中任何已有 Skill 目录。

### Schema-4（`<= 0.11.0`）显式升级

```sh
npx --no-install ty-context upgrade --check
npx --no-install ty-context upgrade --sessions-stopped
```

自动升级支持固定 schema-4（`0.11.0`）基准，未决旧事务须先用兼容的 `0.11.0` CLI 收尾。临时脱敏导出见 `ty-context export-context --help`。

### 源码验证命令

`npm ci`、`npm run build --workspace project-tiny-context-harness`、`npm test`、`node packages/ty-context/dist/cli.js package sync-source`、`node packages/ty-context/dist/cli.js package check-source`。

</details>

---

<div align="center">
  如果 Tiny Context 帮你的 Coding Agent 少踩了不少重复失忆的坑，欢迎点个 Star，或在 <a href="https://github.com/Seven128/project-tiny-context-harness/discussions">Discussions</a> 分享你的项目里 Agent 最常忘掉的边界事实。
</div>
