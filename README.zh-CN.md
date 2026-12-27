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
  <a href="#解决什么痛点">解决痛点</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#日常常用命令">常用命令</a> ·
  <a href="#核心设计思路与工作原理">设计思路</a> ·
  <a href="#实测数据与取舍">实测数据</a> ·
  <a href="#与其他方案对比">方案对比</a> ·
  <a href="README.md">English README</a>
</p>

</div>

---

## 这是什么？

**Tiny Context** 是一套与 Git 仓库绑定的轻量纯文本项目记忆结构（外加可选 CLI），目标是让 **Claude Code、Codex、Cursor、Antigravity、Gemini CLI 或 OpenCode** 变成一个**能高效自动感知什么时候该读、什么时候该写项目上下文的项目助手**——把代码之外、研发全流程必须掌握的持久事实（目标、非目标、已否决方案、隐藏坑点、测试入口）留在仓库里，而不必把所有规矩塞爆 `AGENTS.md`。

不用外挂个人笔记库，也不用搭向量库或后台服务，接入后你的仓库就是这么简单：

```text
your-repo/
├── AGENTS.md                        # 紧凑（~990t 契约）启动引导 + 自动护栏内联目录，所有 AI 编程工具共用
└── project_context/
    ├── global.md                    # 项目目标、禁区边界、核心测试命令
    ├── context.toml                 # 可选路由表：声明哪份文档管哪个代码目录
    └── payments.md                  # 可选模块文档：只有改 src/payments/** 时才加载
```

- **纯 Markdown + TOML 放在 Git 里**：离线直接可读，零数据库、零常驻进程、零 LLM 调用。
- **跨工具中立**：一份记忆跨所有 Coding Agent、团队成员和 CI 共用（平时照样可以用任何 IDE 或 Obsidian 打开编辑 Markdown）。
- **可选 CLI（`ty-context`）**：同步带护栏的内联目录、按文件或 `git diff` 反查归属文档、排查断链与体积膨胀。

---

## 解决什么痛点？

日常用 AI 写代码，反复踩的其实是同一类“项目记忆失灵”的痛点：

- **每次新会话都在“失忆重踩老坑”**：代码本身看不出来的项目决策和暗坑——比如“为什么这里故意不加本地缓存”、“为什么某容器子节点绝不能套外层”、“为什么 Webhook 重试间隔不能缩”——一换新对话就全忘光；Agent 改 `src/payments/refund.ts` 时根本不知道坑的存在，更不可能猜中关键词去搜，只能靠你一遍遍重复叮嘱。
- **平铺就烧 Token / 截断，藏起来又漏读**：把规矩全堆进 `AGENTS.md`，无关对话每次都白背高昂常驻开销，甚至超过宿主单文件截断线（如 24 KB）导致末尾规则被静默丢弃；反过来把文档拆进 `docs/` 或外挂 Obsidian/Notion，Agent 又感知不到当前改的文件关联哪份文档，不手动 `@` 喂给它就不会读。
- **人懒得维护会腐烂，放手让 Agent 写又变流水账垃圾堆**：方案变了文档没人同步更新很快过时；而放开让 Agent 自由记笔记，它很容易把代码流程抄一遍、按日期堆流水账、为凑字数压成看不懂的电报体缩写，或把模块级边界塞进某个角落的代码注释里。
- **多工具切换与团队协作时记忆分裂**：在 Claude Code、Codex、Cursor、Antigravity、Gemini CLI 之间来回切，规则散落在各自宿主文件或个人笔记库里，没法跟着 Git 分支和 PR 同步演进。

**我们的预期目标**：把 Coding Agent 变成一个**跟着仓库走的轻量项目助手**——不用手动反复 `@` 文档，也不用把整库全量塞进提示词，就能**高效自动感知什么时候该读哪份上下文、什么时候该把变更写回哪份上下文**，同时把记忆本身守住“精、准、可读、不膨胀”。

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

## 核心设计思路与工作原理

### 1. 为什么不用 Obsidian 等个人知识库，而做一个仓内轻量 Harness？

**Obsidian** 的定位是**面向个人的、跨项目的发散知识库**：双链互连天生鼓励不断堆积发散文档、不做内容边界与体积约束，检索方式也以主动拉取（搜关键词、标签或顺着双链游走）为主，前提是你已经知道该搜什么。

而**项目上下文**天然与单个代码仓库绑定（跟着 Git 分支、PR 同步演进），涵盖研发全流程中“除代码产物之外、但必须掌握”的持久信息。我们需要的不是再引入一个外挂工具并费力反向改造它，而是直接放在仓库里、能让 Agent 按代码路径**自动感知何时该读、何时该写**的轻量机制。*（如果你喜欢 Obsidian 的编辑体验，照样可以直接用它打开仓库里的 `project_context/` 写文档。）*

### 2. 读侧机制：解决“分层省 Token”与“外层感知力”的根本取舍

渐进式加载本质上在做一对取舍：**分层越深，不需要读上下文时省下的 Token 越多；但真正要读时多出工具查询往返，更致命的是最外层留下的线索越少，Agent 越不知道自己“现在该读或该写哪份上下文”。** 反过来把最外层加厚，又会让无关对话每次都背上常驻 Token 开销。

因此 Tiny Context 按变化频率把上下文拆成 4 层：

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-light.svg" />
  <img alt="Tiny Context L0 到 L3 四层渐进式加载架构图" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" width="100%" />
</picture>
</div>

| 层级 | 对应文件 | 何时加载 | 放什么 |
| --- | --- | --- | --- |
| **L0 + L1（默认 2 层）** | `AGENTS.md`（托管契约 + 自动同步的 Context Map） | 每次自动读（~990t 契约 + 有上限静态目录，目录 `<= 12 KB` 且总计 `<= 20 KB`） | 极简读写契约 + 由 `context.toml` 派生的 1 跳直达目录 |
| **L1（目录真源）** | `project_context/context.toml` | 供 `sync` / `doctor` / `context for` 读取 | 唯一结构化路由表，用目录前缀（`owns`）、可选 `routing = "topic-only"` 全仓主题与 1 行摘要映射模块文档 |
| **L2** | `project_context/**/*.md` | 仅加载默认集 + 命中模块文档 | 读代码看不出的意图、非目标、被否决方案、隐藏坑点、边界与测试入口 |
| **L3** | 代码、类型、检查、设计原型 | 动手干活时通过 `grep`/读取按需查看 | 精确实现值、可代码化的机械约束（共享常量/类型/断言）与设计稿原件 |

为了把默认携带控制在收益与截断护栏内（`12 KB` 目录 / `20 KB` `AGENTS.md`，距 Antigravity 24 KB 截断线留 4 KB 缓冲），同时保住核心上下文的读写感知，`ty-context sync`（默认 `inline_index: "auto"`）按信息在日常开发中的重要程度与命中频率，提供 **5 档 2 层 → 3 层确定性渐进降级**：

1. **`full`（全量 2 层）**：全部活跃按需文档内联（带单层花括号折叠的 `owns`），1 跳直达读写归属。
2. **`core`（核心 2 层）**：先将低频、无代码目录绑定的运维/验证手册（`verification`/`deployment`）折成 1 行目录指针退到 3 层，保住全部代码归属（`owns`）、Area 与全仓横切约束（`topic-only`）继续 1 跳直达。
3. **`compact`（紧凑 2 层）**：完整保留每条路径与 `owns` 映射，只将冗长摘要截断到 72 字符，保住代码路径召回精度。
4. **`outline`（带路标的 3 层）**：逐文件目录放不下时，收缩为 ~1 KB 顶层代码前缀（附文档数）与跨仓主题路标，让 Agent 进入 3 层查询前仍保持第一轮感知力。
5. **纯 3 层兜底（摘除内联块）**：只有连 `outline` 都超限（或显式设 `inline_index: false`）时才移除内联块，退回 `context.toml` 与 `ty-context context for <path>` 查询。

#### 如何把代码目录和文档绑定（`project_context/context.toml`）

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

### 3. 写侧机制：Context 写入质量约束（防止自动维护退化）

如果只解决“自动找得到”，不管“往里写什么、怎么写”，项目记忆很快会被流水账撑爆并逼迫目录提前降级。`AGENTS.md` 契约与 `doctor` 共同守住四条写入约束，和读侧形成闭环：

- **只写读代码本身呈现不出来的持久事实**：记录目标、非目标、被否决的方案与原因（如因脏读回灌放弃本地 TTL 缓存）、隐藏运行时/打包/平台坑点（如虚拟滚动子节点不能套外层、防压缩闭包滞留）、限额属于软目标还是硬上限以及测试入口；绝不复述代码调用流、符号清单或抄写常量值。
- **机械约束用可执行代码锁死，绝不把 Context 迁移成代码注释**：共享常量、类型、lint、构建断言或测试属于可执行护栏；严禁把持久 Context 正文挪进源码注释——注释既污染代码，又会破坏改前按 `owns` 路由的自动感知（新增调用方时看不到藏在别处行内的注释）。
- **面向零上下文的自然句 + 原地更新与主动删除（无损优先）**：把每条约束写清“范围 → 条件/例外 → 防止的代价 → 重估/删除条件”，严禁为凑软字节预算压成电报体缩写、概括缩水有效规则或挤压无辜小文件（宁可略超软目标也不丢有效事实；以“重复”为由删段前须先核实目标文档原样保留每条约束）；“更新”明确包含主动删除——被取代、删除条件已满足、对应功能/坑点已移除或已被可执行代码兜底的陈述直接删除，绝不留存过期备注、改写成历史说明或写日期流水账（历史留给 Git）；整份文档已无有效耐久事实时直接删文件、移除 `context.toml` 注册与指向它的链接并同步 `AGENTS.md`（仅需刻意保留离线查阅时才用无 `owns` 的 `role = "archive"`）；删除前须对照代码与当前事实核实前提确实已不成立——仍在生效的被否决方案与活坑点不是过时历史，拿不准时保留而不靠猜删。
- **无损拆分与“软建议 / 硬告警”分层体检**：文档变大时按“核实删除过时与代码复述 → 机械约束迁进可执行代码 → 启动文件把局部规则下沉到按需文档（不横向拆 `global.md`），按需文件按更细 `owns` 或独立子主题（`topic-only`）拆分”治理；`doctor` 把软体积预算（默认总量 `16 KB`、按需单文件 `24 KB`、组合集 `32 KB`）作为不阻断 `--strict` 的 `advisories` 建议输出，只把真风险（单文件 `>= 45 KB` 读截断、默认总量 `> 24 KB`、内联目录 `< 1 KB` 余量、`owns` 盲区与失效路径、`archive` 残留 `owns`、内部链接与 `#anchor` 断链及宿主遮蔽）放进 `warnings`。

### 4. 适用甜点区间：不追求“通吃所有规模”

因为外层契约和内联目录始终是一段随每次对话携带的常驻前缀，有明确的体积上限，这直接划出了 Tiny Context 的适用区间：

- **太小（1–5 篇短文档、`< 16 KB`）**：直接全部平铺放默认集（`global.md` / `default_files`）一轮读完更划算，`sync` 不会多此一举生成内联目录。
- **甜点区间（~10–50+ 篇活跃模块文档）**：用有上限的极小常驻开销，换来改前确定性 1 跳直达与单归属写回，零向量库、零常驻进程、零分支索引滞后。
- **太大（数百/上千篇企业 Wiki 或开放式模糊检索）**：交给更擅长海量文本管理的系统（如 RAG / 企业知识库）处理，Tiny Context 只负责兜住当前代码仓里绝对不能漏读的核心边界（详见 [FAQ](docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)）。

> 说明：`validate-context` 和 `doctor` 只检查结构可恢复与大小预算，不验证文档内容对错，也不替代测试、CI 和人工评审（完整数据与边界见[评测说明](docs/benchmarking.md)）。

---

## 实测数据与取舍

我们不做“全场景提速”的夸大宣传，而是把**确定性规模曲线**和**受控冷启动盲测**（包含 Tiny Context **不占优**的场景）一并公开（[可复现套件](examples/context-benchmark/) · [完整报告](docs/benchmarking.md)）。

### 1. 确定性体量与 24 KB 截断护栏实测（零 LLM 波动）

直接调用真实 `ty-context sync / doctor / context for`，对照 Antigravity 24 KB 单文件规则截断线：

| 仓库规模 | 总语料 | 平铺单个 `AGENTS.md`（相对 24 KB 上限） | Tiny Context `AGENTS.md`（自动降级档位） | 改单模块加载正文 | 跳数 |
| --- | --- | --- | --- | --- | --- |
| **极小仓**（4 篇全默认） | 10.4 KB | **10.8 KB**（不截断、**更小**） | 3.3 KB（`none`） | 100% | 1 跳 |
| **甜点仓**（20 篇） | 55.8 KB | 56.2 KB（**截断丢 57%**） | **6.5 KB**（`full`） | **13%**（7.4 KB） | 1 跳 |
| **成长仓**（65 篇） | 180.6 KB | 181.0 KB（**截断丢 87%**） | **13.3 KB**（`full`） | **4%**（7.4 KB） | 1 跳 |
| **大型仓**（95 篇） | 267.8 KB | 268.2 KB（**截断丢 91%**） | **13.7 KB**（`compact`，推迟 19 篇运维） | **3%**（7.4 KB） | 1 跳 |
| **超大型仓**（130 篇） | 371.3 KB | 371.7 KB（**截断丢 94%**） | **4.1 KB**（`outline`，781 B 路标） | **2%**（7.4 KB） | 2 跳 |

### 2. 受控冷启动实测（111 次独立会话，`gemini-4-neon-xhigh`，20 篇 / 55.9 KB）

使用隔离目录 `agy -p --new-project` + 全自动行为探针（含 75 次标准实验：5 组 × 5 题 × N=3，外加 36 次完全不含任何规则提示词的纯盲实验；`newIn` = 非缓存新输入，`effIn` = 按 10% 缓存价折算有效输入）：

| 对比组 | 项目专有规则通过率 | 纯盲读任务（`N=9`）<br>步数 · `newIn`（中位）· `effIn` | 全部 4 项读/改任务（`N=12`）<br>`newIn`（中位）· `effIn` | 多文档写回（`N=3`）<br>步数 · 耗时 |
| --- | --- | --- | --- | --- |
| **`no-context`**（纯代码） | **0/9** | — *（标准组 0/9）* | 53.5k (39.6k) · 75.7k | 23.3 · 107s *（仅代码）* |
| **平铺单个 `AGENTS.md`**（55.9 KB） | 9/9 | **12.6** · 30.3k (27.8k) · 53.8k | 29.3k (27.7k) · 48.6k | **23.3 · 104s** |
| **无索引 `docs/`**（20 篇） | 9/9 | 19.1 · 33.4k (24.9k) · 54.9k | 33.1k (34.2k) · 51.1k | 30.0 · 129s *（1 次超时）* |
| **Tiny Context 纯 3 层** | 9/9 | 15.9 · 25.3k (24.2k) · 44.6k | 26.4k (20.8k) · 44.4k | 39.3 · 150s |
| **Tiny Context 默认 2 层** | **9/9** | 14.1 · **22.2k (18.8k) · 40.1k** | **24.2k (18.6k) · 39.6k** | 37.0 · 155s |

- **读侧实测优势**：在 `gemini-4-neon-xhigh` 同等 100% 达标下，默认 2 层相比无索引 `docs/` 减少 **27%–33% 非缓存新输入**（24 KB 截断后区省 **35%–44%**）和 **26%–40% 工具步数**；相比平铺 `AGENTS.md` 减少 **18%–25% 有效输入**；在全部读/控任务上全面优于纯 3 层。
- **诚实交代的取舍**：极小仓（≤ 4–5 篇）直接平铺单个 `AGENTS.md` 更小更简单；20 篇规模下平铺耗时略快 2–4 秒（代价是多付 25%–36% 输入 Token，且 65–130 篇后会丢 87%–94%）；在低频多文档策略写回（`t4`）时，Tiny Context 因同步 `context.toml` 与跑 `sync`/`doctor` 会多花 **~30%–50% 工具步数与耗时**（以低频写维护换高频读省 Token）。
- **证据边界**：强模型 `xhigh` 在 20 篇规模下会主动补读被截断的 `AGENTS.md` 或暴力扫完 `docs/` 从而全部拿到 9/9；以上数据仅锚定当前模型、宿主与 20 篇样本（`N=3`），不推广为全模型通用结论。

---

## 与其他方案对比

| 方案 / 代表项目 | 优点 | 相对 Tiny Context 的取舍 |
| --- | --- | --- |
| **平铺单个 `AGENTS.md` / 散落 `docs/`** | 零门槛，极小仓（≤ 4–5 篇）最优 | 超过 24 KB 触发宿主截断、无关对话烧常驻 Token，或被迫盲扫 `docs/` |
| **Memory Bank**（Cline / Roo 社区） | 固定 6 份纯 Markdown，上手直观 | 把短期任务进度（`activeContext`/`progress`）和持久事实混放，缺少 `owns` 路径路由与截断降级 |
| **规则跨工具同步器**（`rulesync`、`agentsync`） | 一份规则编译分发到 20+ 宿主文件名 | 互补关系：解决宿主格式转换，但不负责模块化按需记忆、`owns` 路由与写入质量护栏 |
| **后台 Hook / 数据库记忆**（`claude-mem`、`beads`） | 自动采集会话进 SQLite/Chroma（`claude-mem`）或 Dolt 任务图（`beads`） | 依赖数据库/后台进程/特定宿主或二次 LLM 压缩，不如随 Git PR 评审的纯文本透明确定 |
| **Spec / 流程框架**（`spec-kit`、`OpenSpec`、`BMAD`） | 完整的 Constitution → Spec → Proposal → Plan → Tasks 研发流 | 仪式感重、按需求不断堆过程产物；Tiny Context 只沉淀定案后的持久事实 |
| **个人知识库 / 图谱 MCP**（`Obsidian`、`basic-memory`） | 个人跨项目双链与编辑体验极佳（照样可用 Obsidian 打开 `project_context/` 写文档） | 天生鼓励跨项目发散囤积，缺少单仓范围收敛、`owns` 路由与体积预算 |
| **代码结构 / 外部文档 / RAG**（`Serena`、`Context7`、LSP、RAG） | LSP 符号感知（`.serena`）、第三方库文档（`Context7`）与海量 Wiki 检索 | 互补关系：代码结构与外部海量文档交给它们，Tiny Context 兜住当前仓库不能漏读的核心边界 |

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

当前源码版本 **0.17.0**，配置 schema **5**（schema 4 需显式执行 `upgrade`）。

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

# 严格风险检查、JSON 输出或自定义体积阈值
npx --no-install ty-context doctor [--strict] [--json] [--context-total-soft-budget <bytes>] [--context-total-warning-budget <bytes>] [--context-file-soft-budget <bytes>] [--on-demand-file-soft-budget <bytes>] [--context-match-soft-budget <bytes>]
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
