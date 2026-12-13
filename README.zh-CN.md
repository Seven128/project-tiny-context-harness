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
├── AGENTS.md                        # 紧凑（~820t 契约）启动引导 + 自动护栏内联目录，所有 AI 编程工具共用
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

只写阅读代码本身呈现不出来的持久事实（如被否决的方案与原因、隐藏的运行时/构建/平台坑点、限额属于软目标还是硬上限；不复述代码流程，也绝不把 Context 迁移成代码注释）：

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
| **L0 + L1（默认 2 层）** | `AGENTS.md`（托管契约 + 自动同步的 Context Map） | 每次自动读（~820t 契约 + 折叠静态 `owns` 目录，目录 `<= 12 KB` 且总计 `<= 20 KB`） | 极简读写契约 + 由 `context.toml` 派生的 1 跳直达目录（超限时自动按 `full → core → compact → outline` 逐步降级，最后才退回纯 3 层） |
| **L1（目录真源）** | `project_context/context.toml` | 供 `sync` / `doctor` / `context for` 读取 | 唯一结构化路由表，用目录前缀（`owns`）、可选 `routing = "topic-only"` 全仓主题声明与 1 行摘要映射模块文档 |
| **L2** | `project_context/**/*.md` | 仅加载默认集 + 命中模块文档 | 代码表达不了的目标、非目标、选型取舍与可删条件、边界与测试入口 |
| **L3** | 代码、类型、检查、设计原型 | 动手干活时通过 `grep`/读取按需查看 | 精确实现值、可代码化的机械约束（共享常量/类型/断言）与设计稿原件 |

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

[[context]]
path = "project_context/engineering-rules.md"
role = "foundation"
read_policy = "on-demand"
routing = "topic-only"
summary = "不归属单一代码目录的跨全仓工程规范"
```

本仓库实测效果（全库 10 份记忆文档共约 4,296 tokens；改 `init.ts` 时精准命中 2 份，**仅加载 ~1,025 tokens / 24%**）：

```sh
$ npx --no-install ty-context context for packages/ty-context/src/lib/init.ts
Matched Context owners (2):
  project_context/areas/harness-package/contracts/package-managed-surfaces.md [on-demand; owns:packages/ty-context/src/lib/init.ts] (~558t) — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
  project_context/areas/harness-package.md [default; area_root:packages/ty-context] (~467t) — Package CLI scope, schema-5 maintenance boundaries, and distribution ownership
```

> **按体量自适应加载**：小项目（3–5 篇、`< 16 KB`）直接放默认集一轮读完（不生成内联目录）。中型项目（~10–50+ 篇模块文档）默认走 **2 层直达（`inline_index: "auto"`）**：`ty-context sync` 把 `context.toml` 的静态目录（路径、单层花括号折叠后的 `owns` 与 1 行摘要，不含动态字节数）自动内联进 `AGENTS.md`，用少量可缓存的常驻目录开销换取开发对话少跑 1 轮查路由并显著降低漏读率。逼近 `12 KB` 目录收益红线或 `20 KB` `AGENTS.md` 安全护栏（距 Antigravity 24 KB 截断线留 4 KB 缓冲）时，`sync` 按确定性代码逐步降级：`full` → `core`（把无 `owns` 的低频 `verification`/`deployment` 运维子手册折成 1 行带目录分组的入口，保住全部代码模块与跨仓总纲 1 跳直达）→ `compact`（保留全部路径与 `owns`，仅截断超长摘要到 72 字符）→ `outline`（逐文件 2 层放不下时，保留 ~1 KB 顶层代码前缀、文档计数与跨仓主题清单作为带路标的 3 层入口，降低裸 3 层漏查率）；只有连 `outline` 都超限（或显式设 `inline_index: false`）时才摘除内联块退回纯 3 层，当前档位在 `doctor`、同步提示与目录标题中均可直接查看。代码内能搜到的交给 `grep`，海量企业 Wiki 交给 RAG 互补（详见 [FAQ](docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)）。

### 核心特点

1. **体积、可读性与路由健康度约束**：防止启动文档与按需文档静默膨胀、失联或压成电报体——`AGENTS.md` 托管契约压在 ~820 tokens，内联目录自动对同前缀 `owns` 做单层花括号折叠并受 **12 KB / 20 KB 安全护栏**保护（距上限 `< 1 KB` 时提前预警）；`doctor`（支持 `--json` / `--strict`）同时盯住默认文档软预算（单文件 **6 KB**、默认总计 **16 KB**）、活跃按需文档软预算（单文件 **24 KB**、超过 **45 KB** 提示单次读取截断风险、同路径多节点聚合 **32 KB** 且给出各文件字节与共享父文档拆解）、无 `owns` 悬空约束节点（支持对全仓横切文档显式标 `routing = "topic-only"`）、全仓通配或失效的静态 `owns` 路径、`archive` 归档隔离（拦截残留 `owns`）、`project_context/**` 内部链接与 `#anchor` 断链、内联目录漂移以及 `AGENTS.override.md` / `GEMINI.md` 配置遮蔽；`context for` 也会在查询期标注超大命中与宽泛通配/无匹配回退路径。
2. **代码相关只写代码呈现不出来的信息，且绝不把 Context 写成代码注释**：共享常量、类型约束、构建/载荷断言优先用可执行代码机制锁住，调用流程、符号清单与常量值交给代码本身和 `grep`；Context 只记录读代码看不出的意图、非目标、被否决的方案（如因脏读回灌放弃本地 TTL 缓存）、隐藏运行时/打包/平台坑点（如虚拟滚动子节点禁止外包层、防压缩闭包滞留）、软目标与硬上限的区分以及可删条件，用面向零上下文的自包含自然句原地更新（超预算时先删旧史或代码可读复述，或按 `owns` 拆分，严禁压成缩写电报体，也严禁把持久 Context 迁移或双写进代码注释）。
3. **自适应四档 2 层 → 3 层渐进式读取**：95% 以上的模块正文始终按需读取（改 A 模块不加载 B~Z 模块）；中型项目享 1 跳直达，大型仓按 `full → core → compact → outline` 确定性逐步降级（优先保住代码模块 `owns` 召回与顶层目录路标），仅极端规模才退回纯 3 层，零迁移成本。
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

当前源码版本 **0.16.1**，配置 schema **5**（schema 4 需显式执行 `upgrade`）。

### 安全文件维护与同步

```sh
# 创建、登记、安全移动 Context 文件（默认预览，加 --apply 落盘）
npx --no-install ty-context context create --path project_context/payments.md --role domain
npx --no-install ty-context context register --path project_context/payments.md --role domain --summary "支付边界" --owns "src/payments/**" [--routing path|topic-only] [--apply]
npx --no-install ty-context context move --from project_context/payments.md --to project_context/billing.md [--apply]
npx --no-install ty-context context transaction status|complete|rollback

# 刷新 AGENTS.md 托管契约与自动护栏内联目录，完整保留你的手写正文
# （在 .agent/config.yaml 设 `inline_index: false` 可切回纯 3 层模式）
npx --no-install ty-context sync

# 严格预算模式、JSON 输出或自定义软预算阈值
npx --no-install ty-context doctor [--strict] [--json] [--context-file-soft-budget <bytes>] [--context-total-soft-budget <bytes>] [--on-demand-file-soft-budget <bytes>] [--context-match-soft-budget <bytes>]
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
