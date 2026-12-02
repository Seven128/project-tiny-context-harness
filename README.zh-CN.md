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
  <a href="#这是什么">这是什么</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#日常常用命令">常用命令</a> ·
  <a href="#真实示例">真实示例</a> ·
  <a href="#工作原理与设计思路">工作原理</a> ·
  <a href="#与其他方案对比">方案对比</a> ·
  <a href="README.md">English README</a>
</p>

</div>

---

## 这是什么？

**Tiny Context** 是一套放在 Git 仓库里的极简纯文本结构（外加一个可选 CLI），专门用来保存**代码之外的项目记忆**——项目目标、哪些地方别乱动、历史选型理由、该跑哪条测试命令——让每次新开的 **Claude Code、Codex、Cursor、Antigravity、Gemini CLI 或 OpenCode** 会话都能按需读准，不用把所有规矩全塞进一个越写越肿的 `AGENTS.md`。

不用搭向量库，也不用装后台服务，接入后你的仓库就是这么简单：

```text
your-repo/
├── AGENTS.md                        # 极薄（~500 tokens）启动引导，所有 AI 编程工具共用
└── project_context/
    ├── global.md                    # 项目目标、禁区边界、核心测试命令
    ├── context.toml                 # 可选路由表：声明哪份文档管哪个代码目录
    └── payments.md                  # 可选模块文档：只有改 src/payments/** 时才加载
```

- **纯 Markdown + TOML 放在 Git 里**：离线直接可读，零数据库、零常驻进程、零 LLM 调用。
- **跨工具中立**：一份记忆跨所有 Coding Agent、团队成员和 CI 共用（写文档时用任何 IDE，甚至用 Obsidian 打开编辑都行）。
- **可选 CLI（`ty-context`）**：按文件路径或 `git diff` 反查归属文档、检查路径断链、在启动文档变大时给出预算提醒。

---

## 快速开始

### 1. 初始化（需要 Node.js 24+）

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
```

默认**只创建 4 个干净文件**：`AGENTS.md`、`.agent/config.yaml`、`project_context/global.md`、`project_context/context.toml`，绝不往项目里塞 Skill、Hook、Makefile 或 CI。

<details>
<summary>已有仓库、指定 Agent 目录，或 Python / Go / Rust 等非 Node 仓库怎么用？</summary>

<br />

- **已有仓库接入**：加 `--adopt`（`npx --no-install ty-context init --adopt`）。
- **指定宿主配置目录**（项目记忆仍共用 `project_context/**`，不会分裂）：
  ```sh
  npx --no-install ty-context init --harness-folder .agents    # Antigravity (AGY)
  npx --no-install ty-context init --harness-folder .claude    # Claude Code
  npx --no-install ty-context init --harness-folder .codex     # Codex
  npx --no-install ty-context init --harness-folder .cursor    # Cursor
  npx --no-install ty-context init --harness-folder .gemini    # Gemini CLI
  npx --no-install ty-context init --harness-folder .opencode  # OpenCode / Cline / Roo
  ```
- **非 Node 仓库 / 不想动 `package.json`**：可以不装任何依赖，直接在 Git 里放 `AGENTS.md`、`project_context/global.md`、`project_context/context.toml` 离线使用；想跑检查或反查 diff 时，临时用 `npx` 执行一次即可：
  ```sh
  npx --yes project-tiny-context-harness validate-context
  npx --yes project-tiny-context-harness doctor
  npx --yes project-tiny-context-harness context for --git-diff
  ```

</details>

### 2. 往 `project_context/global.md` 写 5–10 行真实项目规则

只写代码本身看不出来、但新会话反复会踩坑的内容：

```md
# Payments Service

- 目标：安全处理下单扣款与退款，禁止产生重复扣款。
- 边界：禁止手改 `generated/` 下的生成文件；禁止缩短 Webhook 重试间隔（渠道限流事故 #412）。
- 验证：改完支付逻辑跑 `npm test -- payments`；发布前跑 `npm run smoke:webhook`。
```

### 3. 新开一个 Agent 对话试一下

直接对新开的 Claude Code / Codex / Cursor / Antigravity 会话发这句：

```text
先读取 AGENTS.md 和 project_context/**，在提任何代码改动前，先总结本项目的目标、边界与验证命令。
```

---

## 日常常用命令

当项目长大、在 `project_context/context.toml` 里按模块拆出多份文档后，日常就用这 4 条命令：

```sh
# 1. 查看全部项目记忆与估算 Token 数
npx --no-install ty-context context list --index

# 2. 改某个文件前，精准找出归属的记忆文档
npx --no-install ty-context context for src/payments/refund.ts

# 3. 提交代码或提 PR 前，按 git diff 反查受影响的记忆文档
npx --no-install ty-context context for --git-diff        # 工作区 + 未跟踪变更
npx --no-install ty-context context for --staged          # 仅已暂存变更（适合 pre-commit）
npx --no-install ty-context context for --base main       # 相对基准分支（适合 CI / PR）

# 4. 检查断链、大小写冲突以及启动文档是否超预算
npx --no-install ty-context validate-context
npx --no-install ty-context doctor
```

<div align="center">
  <img src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/demo-terminal.gif" alt="Tiny Context 命令行演示：init、context list --index、context for、doctor" width="840" />
</div>

---

## 真实示例

不想先安装？可以直接在 GitHub 上点开看成品长什么样：

- **独立最小示例仓**：[examples/minimal-context-sample/](examples/minimal-context-sample/) — 一个小服务示例，展示新会话如何直接恢复“只建议标签、绝不自动改 GitHub 标签”的边界（[演练说明](docs/examples/fresh-agent-recovery.md)）。
- **本仓库自身实战**：[AGENTS.md](AGENTS.md) · [project_context/global.md](project_context/global.md) · [project_context/context.toml](project_context/context.toml)。

---

## 工作原理与设计思路

Tiny Context 按变化频率把上下文拆成 4 层，让新会话只加载本次任务真正碰到的那一小块：

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-light.svg" />
  <img alt="Tiny Context L0 到 L3 四层渐进式加载架构图" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" width="100%" />
</picture>
</div>

| 层级 | 对应文件 | 何时加载 | 放什么 |
| --- | --- | --- | --- |
| **L0** | `AGENTS.md`（托管块） | 每次自动读（~500 tokens） | 极简读写约定与证据/授权边界 |
| **L1** | `project_context/context.toml` | 定位归属文档时 | 轻量路由表，用目录前缀（`owns`）映射模块文档 |
| **L2** | `project_context/**/*.md` | 仅加载默认集 + 命中文档 | 拍板后的目标、非目标、选型理由、边界与测试入口 |
| **L3** | 代码、测试、设计原型 | 动手干活时按需读 | 精确实现值、接口规范与设计稿原件 |

### 如何把代码目录和文档绑定（`project_context/context.toml`）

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
```

本仓库实测效果（全库 10 份记忆文档共约 4,296 tokens；改 `init.ts` 时精准命中 2 份，**仅加载 ~1,025 tokens / 24%**）：

```sh
$ npx --no-install ty-context context for packages/ty-context/src/lib/init.ts
Matched Context owners (2):
  project_context/areas/harness-package/contracts/package-managed-surfaces.md [on-demand; owns:packages/ty-context/src/lib/init.ts] (~558t) — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
  project_context/areas/harness-package.md [default; area_root:packages/ty-context] (~467t) — Package CLI scope, schema-5 maintenance boundaries, and distribution ownership
```

> **按体量决定要不要拆层**：小项目（3–5 篇文档、远低于 16 KB 默认预算）直接放默认集一轮读完最省事，没必要硬拆徒增工具调用；等模块文档增长后再拆成 `on-demand` + `owns`，而海量企业 Wiki 与开放式检索则交给 RAG / 代码检索互补（详见 [FAQ](docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)）。

### 核心特点

1. **体积约束**：用明确的大小上限防止越写越胖——常驻启动文件 `AGENTS.md` 压在 ~500 tokens（超过 **24 KB** 会告警），`doctor` 还会盯住默认加载文档的软预算（单文件 **6 KB**、默认总计 **16 KB**）以及 `AGENTS.override.md` / `GEMINI.md` 配置遮蔽。
2. **内容范围明确，查找精准**：只存当前项目研发各阶段沉淀下来的、代码实现之外的定案事实（不混入个人跨项目笔记，也不记日常任务进度）。正因为范围收得干净、文档不多，可以低成本把全部模块完整列进 `context.toml` 并绑定代码目录（`owns`），改代码前查文档、提交前用 `--git-diff` 反查更新都能直接命中，不用靠模糊检索碰运气。
3. **渐进式读取**：按 L0 → L1 → L2 → L3 逐层展开，新会话只背极薄的启动契约，干活时只打开当前模块相关的 1–2 份文档，无关模块零加载。
4. **轻量**：默认只有 4 个纯文本 Git 文件，不需要向量库、后台进程或 LLM 调用，CLI 本身也可选；不绑定特定编辑器或 AI 工具，跨 Claude Code、Codex、Cursor、Antigravity 直接复用。

> 说明：`validate-context` 和 `doctor` 只检查结构可恢复与大小预算，不验证文档内容对错，也不替代测试、CI 和人工评审（详见[评测边界](docs/benchmarking.md)）。

---

## 与其他方案对比

| 方案 | 优点 | 相对 Tiny Context 的取舍 |
| --- | --- | --- |
| **单个 `AGENTS.md` / `docs/`** | 小项目零门槛起步 | 项目变大很快突破 10–24 KB、全量烧 Token，或散在 `docs/` 里缺少确定性路径映射 |
| **Obsidian / Notion（含 MCP）** | 个人跨项目笔记与编辑体验极佳（甚至可以直接拿 Obsidian 打开 `project_context/` 写文档） | 天生鼓励跨项目囤积，缺少单仓范围收敛、`owns` 路径路由、软体积约束和跨工具 CI 校验 |
| **宿主自带规则**（`CLAUDE.md`、`.cursor/rules`、`GEMINI.md`） | 单一工具内原生自动注入 | 绑定单一厂商，多工具混用时规则立刻漂移 |
| **重型 Spec / 流程框架** | 完整的 PRD → Plan → Task 模板 | 仪式感重、过程产物越积越多，日常维护成本高 |
| **代码检索 / LSP / RAG / MCP 记忆** | 适合海量代码库、企业 Wiki 和开放式模糊检索 | 互补关系：RAG 在海量语料里用概率检索换速度与可控窗口，Tiny Context 负责当前仓库绝对不能漏读的几十份核心边界 |

完整对比与常见疑问见 [方案对比](docs/comparison.md) 和 [FAQ](docs/faq.md)。

---

## 文档导航

| 主题 | 文档 |
| --- | --- |
| 多宿主接入（Antigravity / Claude Code / Codex / Cursor / Gemini CLI / OpenCode） | [多宿主接入指南](docs/agent-surface-recipes.md) |
| 已有仓库增量接入 | [已有仓库接入指南](docs/adopt-existing-repo.md) |
| 方案对比与常见问答 | [方案对比](docs/comparison.md) · [FAQ](docs/faq.md) |
| 设计原则与产品规格 | [设计原则](docs/DESIGN_PRINCIPLES.md) · [产品规格](PROJECT_SPEC.md) |
| 声明设计原型权威源（`ty-context-controlling-source`） | [设计资源指南](docs/design-resources.md) |
| 评测与证据边界 | [评测边界说明](docs/benchmarking.md) |
| 更新日志与版本迁移 | [更新日志](CHANGELOG.md) · [迁移说明](packages/ty-context/migrations/README.md) |
| 可选配套全局工作流插件 | [project-workflow-skills](https://github.com/Seven128/project-workflow-skills) |

---

<details>
<summary><strong>高级维护命令、安全文件事务、版本升级与源码验证</strong></summary>

<br />

当前源码版本 **0.14.1**，配置 schema **5**（schema 4 需显式执行 `upgrade`）。

### 安全文件维护与同步

```sh
# 创建、登记、安全移动 Context 文件（默认预览，加 --apply 落盘）
npx --no-install ty-context context create --path project_context/payments.md --role domain
npx --no-install ty-context context register --path project_context/payments.md --role domain --summary "支付边界" --owns "src/payments/**" [--apply]
npx --no-install ty-context context move --from project_context/payments.md --to project_context/billing.md [--apply]
npx --no-install ty-context context transaction status|complete|rollback

# 仅刷新 AGENTS.md 托管块，完整保留你的正文
npx --no-install ty-context sync

# 严格预算模式 / 自定义软预算阈值
npx --no-install ty-context doctor [--strict] [--context-file-soft-budget <bytes>] [--context-total-soft-budget <bytes>]
```

- **可恢复事务落盘**：`register` / `move` 默认 dry-run；`--apply` 经路径安全检查、CAS 字节校验、无损 manifest 补丁与可恢复事务日志（`context-mutation-journal-v3`，恢复兼容 `context-mutation-journal-v2`，无法识别的 `pre-v2` 记录需用匹配版本人工恢复，无 `--force` 绕过）落盘。
- **本地设计源声明**：在 Context 文档里通过 `<!-- ty-context-controlling-source domain="product|technical|design|acceptance|external" path="docs/api.md" -->` 挂接本地 UTF-8 原件，由 `validate-context` 校验路径有效性与冲突。
- **离线读取与 JSON**：所有查询命令均支持 `--json`；清单非法时返回非零退出码，解析失败一律视为不完整而非空集。

### 从 0.13.x 升级（配套工作流 Skill 已解耦拆出）

自 `0.14.0` 起，跨项目复用的 5 套研发流程 Skill（`solution-research`、`design-resource`、`durable-goal`、`development-execution`、`handoff`）已拆出至独立全局插件 [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills)。

- `ty-context skill` 在 `0.14.0` 已退役（调用会明确报错并给出迁移指引）。
- 既有 `0.13.x` 消费仓升至 `0.14.x` 为 `sync-only`，`init`、`sync`、`upgrade` **绝不自动删除**仓库中任何已有 Skill 目录。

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
