<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/hero-light.svg" />
  <img alt="Tiny Context — Keep durable project memory. Drop the ceremony." src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/hero-dark.svg" width="100%" />
</picture>

<br />

[![npm version](https://img.shields.io/npm/v/project-tiny-context-harness?style=flat-square&color=10b981&label=npm)](https://www.npmjs.com/package/project-tiny-context-harness)
[![Package CI](https://img.shields.io/github/actions/workflow/status/Seven128/project-tiny-context-harness/package.yml?branch=main&style=flat-square&label=CI)](https://github.com/Seven128/project-tiny-context-harness/actions/workflows/package.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Seven128/project-tiny-context-harness/badge)](https://scorecard.dev/viewer/?uri=github.com/Seven128/project-tiny-context-harness)
[![Node.js >=24](https://img.shields.io/node/v/project-tiny-context-harness?style=flat-square&color=38bdf8)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/github/license/Seven128/project-tiny-context-harness?style=flat-square&color=6366f1)](https://github.com/Seven128/project-tiny-context-harness/blob/main/LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/Seven128/project-tiny-context-harness?style=flat-square&color=f59e0b)](https://github.com/Seven128/project-tiny-context-harness/stargazers)

<p>
  <a href="#what-is-tiny-context">What Is It?</a> ·
  <a href="#what-pain-does-it-solve">Pain Points</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#everyday-commands">Commands</a> ·
  <a href="#core-design-and-how-it-works">Core Design</a> ·
  <a href="#measured-trade-offs">Benchmarks</a> ·
  <a href="#how-it-compares">Comparison</a> ·
  <a href="https://github.com/Seven128/project-tiny-context-harness/blob/main/README.zh-CN.md">Chinese (Simplified)</a>
</p>

</div>

---

## What Is Tiny Context?

**Tiny Context** is a lightweight, repo-bound plain-text memory layout (plus an optional CLI) that turns **Claude Code, Codex, Cursor, Antigravity, Gemini CLI, or OpenCode** into a project assistant that **efficiently auto-senses when to read and when to write** durable non-code project context—goals, non-goals, rejected approaches, hidden traps, and test entrypoints—inside Git without bloating `AGENTS.md`.

Instead of stuffing everything into one giant rules file, bolting on an external note vault, or running a vector database, your repo simply looks like this:

```text
your-repo/
├── AGENTS.md                        # Compact (~990t contract) startup guide + auto-bounded Context Map shared by all coding agents
└── project_context/
    ├── global.md                    # Project goals, non-goals, and core verification commands
    ├── context.toml                 # Optional map: which doc covers which code folder
    └── payments.md                  # Optional module doc — loaded only when touching src/payments/**
```

- **Plain Markdown + TOML in Git**: works offline, zero database, zero background daemon, zero LLM API calls.
- **Tool-neutral**: one shared memory folder across coding agents, teams, and CI (and you can edit the Markdown in any IDE—or even Obsidian).
- **Optional CLI (`ty-context`)**: syncs the bounded Context Map, routes files or `git diff` to owning docs, checks broken paths/links, and flags budget bloat.

---

## What Pain Does It Solve?

Daily AI-assisted development keeps hitting the same four memory failures:

- **Fresh-session amnesia & unknown-unknown traps**: settled decisions and pitfalls that code alone cannot reveal—why a query intentionally skips caching, why a container child must stay unwrapped, why a retry interval cannot shrink—vanish in every new session. An agent editing `src/payments/refund.ts` will never guess the right keyword to search for a trap it has never heard of.
- **The flat-vs-hidden dilemma**: pasting every rule into one `AGENTS.md` burns always-on tokens on unrelated chats and eventually hits host truncation limits (e.g., 24 KB); splitting notes into `docs/` or an external Obsidian/Notion vault leaves the agent blind to which doc applies unless you manually `@`-mention it every time.
- **Doc rot—or AI-generated doc bloat**: human-maintained docs quickly drift after code changes, while unconstrained agent writes pile up dated logs, copy code flows, compress rules into unreadable shorthand, or scatter cross-module boundaries inside random code comments.
- **Cross-tool fragmentation**: switching across Claude Code, Codex, Cursor, Antigravity, or Gemini CLI splits rules across vendor files or personal vaults that cannot branch or review alongside code in Git.

**The goal**: make your coding agent a lightweight, repo-bound project assistant that automatically knows **which context to read** before changing code and **where to update** durable facts afterward—while keeping project memory lean, clear, and bounded.

---

## Quick Start

### 1. Initialize in your repo (Node.js 24+)

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
```

That creates **only 4 files**: `AGENTS.md`, `.agent/config.yaml`, `project_context/global.md`, and `project_context/context.toml`. No skills, hooks, Makefiles, or CI workflows are added.

<details>
<summary>Existing repo, custom agent folder, or non-Node repo (Python / Go / Rust)?</summary>

<br />

- **Existing repository**: add `--adopt` (`npx --no-install ty-context init --adopt`).
- **Pick a host config folder** (project memory still stays shared in `project_context/**`):
  ```sh
  npx --no-install ty-context init --harness-folder .agents    # Antigravity (AGY)
  npx --no-install ty-context init --harness-folder .claude    # Claude Code
  npx --no-install ty-context init --harness-folder .codex     # Codex
  npx --no-install ty-context init --harness-folder .cursor    # Cursor
  npx --no-install ty-context init --harness-folder .gemini    # Gemini CLI
  npx --no-install ty-context init --harness-folder .opencode  # OpenCode / Cline / Roo
  ```
- **Python / Go / Rust / no `package.json`**: you do not have to install anything—just keep `AGENTS.md`, `project_context/global.md`, and `project_context/context.toml` in Git. Whenever you want to run checks or diff routing, run one-off commands with `npx`:
  ```sh
  npx --yes project-tiny-context-harness validate-context
  npx --yes project-tiny-context-harness doctor
  npx --yes project-tiny-context-harness context for --git-diff
  ```

</details>

### 2. Write 5–10 lines of real project rules in `project_context/global.md`

Only write durable facts that reading the code cannot show (for example, rejected approaches, hidden runtime/platform traps, or whether a limit is a soft target vs. a hard cap—never narrate code flows or dump Context into code comments):

```md
# Payments Service

- Goal: process checkout charges and refunds safely without duplicate billing.
- Boundaries: never hand-edit files under `generated/`; do not shorten webhook retry intervals (provider rate-limit incident #412).
- Verification: run `npm test -- payments` after changes; run `npm run smoke:webhook` before release.
```

### 3. Start a new agent chat & verify

Ask a fresh Claude Code / Codex / Cursor / Antigravity session:

```text
Read AGENTS.md and project_context/**, then summarize our goals, boundaries, and test commands before editing any code.
```

---

## Everyday Commands

Once your repo grows beyond a few docs and you add module entries to `project_context/context.toml`, these 4 commands cover daily use:

```sh
# 1. See all memory docs and their estimated token counts
npx --no-install ty-context context list --index

# 2. Find which docs govern a specific file you are about to edit
npx --no-install ty-context context for src/payments/refund.ts

# 3. Before committing or opening a PR, see which docs cover your git diff
npx --no-install ty-context context for --git-diff        # working tree + untracked
npx --no-install ty-context context for --staged          # staged changes (pre-commit)
npx --no-install ty-context context for --base main       # branch changes (CI / PR)

# 4. Check for broken paths, case collisions, and oversized startup docs
npx --no-install ty-context validate-context
npx --no-install ty-context doctor
```

<div align="center">
  <img src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/demo-terminal.gif" alt="Tiny Context CLI walkthrough: init, context list --index, context for, doctor" width="840" />
</div>

---

## Examples

Want to see what a real setup looks like without installing anything?

- **Tiny standalone sample**: [examples/minimal-context-sample/](https://github.com/Seven128/project-tiny-context-harness/tree/main/examples/minimal-context-sample) — a small issue-labeling repo showing how fresh sessions recover a "suggest labels only, never mutate GitHub" rule ([walkthrough](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/examples/fresh-agent-recovery.md)).
- **This repository itself**: [AGENTS.md](https://github.com/Seven128/project-tiny-context-harness/blob/main/AGENTS.md) · [project_context/global.md](https://github.com/Seven128/project-tiny-context-harness/blob/main/project_context/global.md) · [project_context/context.toml](https://github.com/Seven128/project-tiny-context-harness/blob/main/project_context/context.toml).

---

## Core Design and How It Works

### 1. Why a Repo-Bound Harness Instead of Obsidian / Personal PKM?

Personal knowledge tools like **Obsidian** are built as **personal, cross-project, divergent vaults**: backlinks and freeform graphs excel at accumulating unbounded notes, and retrieval is predominantly pull-based (you search or follow links once you already know what to look for).

Project context is the opposite: it is **bound to one Git repository** (branching and reviewing with code) and covers everything across the R&D lifecycle that code alone cannot express, yet an agent must know before acting. Rather than bolting an external tool onto every repo and trying to constrain it into path-routed, size-bounded agent memory, Tiny Context keeps a minimal plain-text harness natively inside Git. *(You can still open `project_context/` in Obsidian anytime if you prefer editing Markdown there.)*

### 2. Read Side: Solving the "Layering vs. Awareness" Trade-Off

Progressive loading makes a fundamental trade-off: **deeper layering saves tokens when a session doesn't need context, but adds lookup round-trips when it does—and thins outer-layer cues so the agent forgets *when* to read or update context.** Putting more into the always-on outer layer restores awareness, at the cost of carrying more tokens every turn.

Tiny Context balances this across 4 layers by change rate:

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-light.svg" />
  <img alt="Tiny Context Progressive Loading L0 to L3 Architecture" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" width="100%" />
</picture>
</div>

| Layer | File | When it's loaded | What goes here |
| --- | --- | --- | --- |
| **L0 + L1 (2-layer default)** | `AGENTS.md` (managed contract + auto-synced Context Map) | Always (~990t contract + bounded static map within `12 KB` map / `20 KB` total) | Short read/write contract + 1-hop static directory derived from `context.toml` |
| **L1 (source of truth)** | `project_context/context.toml` | Source for `sync`, `doctor`, and `context for` | Canonical map binding code folder globs (`owns`), optional `routing = "topic-only"` cross-cutting docs, and 1-line summaries |
| **L2** | `project_context/**/*.md` | Only default + matched module docs | Code-invisible intent, non-goals, rejected alternatives, hidden traps, boundaries, test entrypoints |
| **L3** | Code, types, checks, design specs | On demand via `grep`/read while coding | Exact implementation values, executable mechanical invariants, adopted design prototypes |

To keep always-on cost bounded while preserving awareness of what matters most during daily coding, `ty-context sync` (`inline_index: "auto"`, default) degrades the inline Context Map deterministically across **5 stages** ordered by importance and hit frequency before crossing the `12 KB` map / `20 KB` `AGENTS.md` safety caps (leaving 4 KB ahead of Antigravity's 24 KB truncation limit):

1. **`full` (2-layer)**: all active on-demand owners inline (with single-level brace-folded `owns`) for 1-hop read/write discovery.
2. **`core` (2-layer)**: defers low-frequency, unowned `verification`/`deployment` runbooks into one folder-grouped pointer line to `context.toml`, keeping every code-owning (`owns`), `area`, and `topic-only` doc 1-hop.
3. **`compact` (2-layer)**: keeps every path and `owns` pattern intact while trimming verbose inline summaries to 72 chars.
4. **`outline` (guided 3-layer)**: replaces the file list with a ~1 KB coarse signpost (defaults, areas, top-level owned code prefixes with doc counts, cross-cutting topic paths) so 3-layer lookup keeps turn-1 discoverability.
5. **Pure 3-layer fallback (omitted)**: omits the inline block only if even `outline` exceeds the caps (or when `inline_index: false`), relying on `context.toml` and `ty-context context for <path>`.

#### Mapping Code Folders to Docs (`project_context/context.toml`)

```toml
default_files = ["project_context/architecture.md"]

[[areas]]
id = "payments"
root = "src/payments"
context = "project_context/areas/payments.md"
kind = "service"
summary = "Payment lifecycle, ledger boundaries, and provider constraints"

[[context]]
path = "project_context/areas/payments/recovery.md"
role = "domain"
read_policy = "on-demand"
summary = "Idempotency keys, webhook retry limits, and settlement recovery rules"
owns = ["src/payments/recovery/**", "src/payments/webhooks/**"]

[[context]]
path = "project_context/engineering-rules.md"
role = "foundation"
read_policy = "on-demand"
routing = "topic-only"
summary = "Cross-cutting engineering conventions not owned by one code folder"
```

Real output measured on this repository (10 memory docs totaling ~4,296 estimated tokens — editing `init.ts` matches just 2 owning docs, **~1,025 tokens / 24%**):

```sh
$ npx --no-install ty-context context for packages/ty-context/src/lib/init.ts
Matched Context owners (2):
  project_context/areas/harness-package/contracts/package-managed-surfaces.md [on-demand; owns:packages/ty-context/src/lib/init.ts] (~558t) — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
  project_context/areas/harness-package.md [default; area_root:packages/ty-context] (~467t) — Package CLI scope, schema-5 maintenance boundaries, and distribution ownership
```

### 3. Write Side: Context Write-Quality Constraints

Auto-sensing when to write only works if memory stays lean and readable over time. The `AGENTS.md` contract and `doctor` diagnostics enforce four write-quality rules that close the loop with progressive reading:

- **Write only what reading the code cannot show**: record goals, non-goals, rejected alternatives (e.g., skipping a local TTL cache after a stale-read bug), hidden runtime/build/platform traps (e.g., unwrapped virtualization children or minifier closure leaks), soft-target vs. hard-cap intent, and operational entrypoints—never narrate code flows, list symbols/flags, or copy exact constants.
- **Enforce mechanics in executable code—never dump Context into code comments**: lock mechanical invariants into shared constants, types, linters, or tests. Never migrate durable Context prose into source comments: comments pollute code and break pre-edit `owns` discovery whenever a new caller or wrapper is added elsewhere.
- **Zero-context prose, updated and deleted in place (lossless first)**: write clear, self-contained sentences with *scope → conditions/exceptions → prevented cost → reassessment/deletion condition*—never compress into cryptic shorthand, shorten/paraphrase live rules, or trim unrelated small files just to clear a soft byte budget (prefer staying above a soft target over losing live facts, and verify the destination owner preserves every constraint before removing a suspected duplicate). Updating includes proactively deleting statements that are superseded, meet their deletion condition, describe removed features/traps, or are now enforced in executable code—without rewriting retired notes as history or appending dated changelogs (Git owns history); when an entire Context file has no remaining live durable facts, delete it, remove its `context.toml` entry and incoming links, and sync `AGENTS.md` (reserving `role = "archive"` with no `owns` only for intentional offline reference). Verify in code and current facts that a premise is truly gone before deleting—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain.
- **Split cleanly, separate soft advisories from real warnings**: when an owner grows large, prune verified-obsolete or code-readable restatements → move mechanics into executable code → offload non-global rules from default files (never splitting `global.md` horizontally) or split on-demand files by narrower `owns` (or independent sub-topics for `topic-only` docs). `doctor` reports soft footprint budgets (`16 KB` total default, `24 KB` on-demand file, `32 KB` match set) as nonblocking `advisories` (never failing `--strict`), reserving `warnings` for real hazards (`>= 45 KB` single-read truncation, `> 24 KB` heavy total default, `< 1 KB` inline map headroom, `owns` blind spots or stale globs, `archive` residual `owns`, broken intra-Context links/`#anchor`s, and host override shadowing).

### 4. Sweet Spot: Where Tiny Context Fits Best

Because the outer contract and inline Context Map always travel with every conversation within a hard budget, Tiny Context has an explicit sweet spot rather than trying to replace every tool:

- **Too small (1–5 short docs, `< 16 KB`)**: skip layering and keep everything flat in defaults (`global.md` / `default_files`); `sync` emits no inline map.
- **Sweet spot (~10–50+ active module docs)**: bounded always-on prefix cost buys 1-hop deterministic read/write awareness across Git branches—zero DB, zero daemon, zero index drift.
- **Too large (hundreds/thousands of enterprise wikis or open-ended fuzzy search)**: use RAG or dedicated knowledge search systems for bulk corpora, keeping Tiny Context strictly for the repository's must-not-miss invariants ([full trade-offs & FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)).

> Note: `validate-context` and `doctor` check structure and size budgets only—tests, CI, and human review still own code correctness ([full benchmark & evidence boundary](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/benchmarking.md)).

---

## Measured Trade-Offs

Rather than claiming universal speedups, we measure both deterministic scaling and controlled cold-start sessions—including where Tiny Context is **not** better ([reproducible suite](https://github.com/Seven128/project-tiny-context-harness/tree/main/examples/context-benchmark) · [full tables](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/benchmarking.md)).

### 1. Deterministic Scale & 24 KB Cap Survival (Zero LLM)

Measured directly via `ty-context sync / doctor / context for` against Antigravity's 24 KB single-file rule cap:

| Repo Scale | Total Context | Flat `AGENTS.md` (vs 24 KB Cap) | Tiny Context `AGENTS.md` (Auto Tier) | Single-Module Body Read | Hops |
| --- | --- | --- | --- | --- | --- |
| **Small** (4 default docs) | 10.4 KB | **10.8 KB** (fits; **smaller**) | 3.3 KB (`none`) | 100% | 1 |
| **Sweet Spot** (20 docs) | 55.8 KB | 56.2 KB (**57% truncated**) | **6.5 KB** (`full`) | **13%** (7.4 KB) | 1 |
| **Growing** (65 docs) | 180.6 KB | 181.0 KB (**87% truncated**) | **13.3 KB** (`full`) | **4%** (7.4 KB) | 1 |
| **Large** (95 docs) | 267.8 KB | 268.2 KB (**91% truncated**) | **13.7 KB** (`compact`, 19 ops deferred) | **3%** (7.4 KB) | 1 |
| **Very Large** (130 docs) | 371.3 KB | 371.7 KB (**94% truncated**) | **4.1 KB** (`outline`, 781 B signpost) | **2%** (7.4 KB) | 2 |

### 2. Controlled Cold-Start Sessions (111 Runs, `gemini-4-neon-xhigh`, 20 Docs / 55.9 KB)

Isolated `agy -p --new-project` runs with automated behavioral probes (75 hinted trials across 5 arms × 5 tasks × N=3 + 36 pure-blind trials with zero policy hints in prompts; `newIn` = non-cached input, `effIn` = `newIn + 0.1 × cache_read`):

| Arm | Project-Rule Pass | Pure-Blind Read (`N=9`)<br>Tools · `newIn` (Med) · `effIn` | All 4 Read/Code (`N=12`)<br>`newIn` (Med) · `effIn` | Multi-Doc Write-Back (`N=3`)<br>Tools · Wall Time |
| --- | --- | --- | --- | --- |
| **`no-context`** (code only) | **0/9** | — *(0/9 on hinted)* | 53.5k (39.6k) · 75.7k | 23.3 · 107s *(code only)* |
| **Flat `AGENTS.md`** (55.9 KB) | 9/9 | **12.6** · 30.3k (27.8k) · 53.8k | 29.3k (27.7k) · 48.6k | **23.3 · 104s** |
| **Unindexed `docs/`** (20 files) | 9/9 | 19.1 · 33.4k (24.9k) · 54.9k | 33.1k (34.2k) · 51.1k | 30.0 · 129s *(1 timeout)* |
| **Tiny Context Pure 3-Layer** | 9/9 | 15.9 · 25.3k (24.2k) · 44.6k | 26.4k (20.8k) · 44.4k | 39.3 · 150s |
| **Tiny Context Default 2-Layer** | **9/9** | 14.1 · **22.2k (18.8k) · 40.1k** | **24.2k (18.6k) · 39.6k** | 37.0 · 155s |

- **Read-path advantage**: at identical 100% pass rate on `gemini-4-neon-xhigh`, default 2-layer cut non-cached `newIn` by **27%–33%** (up to **35%–44%** on post-24KB modules) and tool calls by **26%–40%** vs. unindexed `docs/`, cut effective input by **18%–25%** vs. flat `AGENTS.md`, and beat pure 3-layer on every read and unowned-control task.
- **Honest trade-offs**: flat `AGENTS.md` is smaller on tiny repos (≤ 4–5 docs) and ~2–4s faster in wall time on 20 docs (while burning 25%–36% more input tokens and breaking past 24 KB); on infrequent multi-doc policy write-backs (`t4`), Tiny Context pays **~30%–50% extra tool steps/time** to keep `context.toml` and `AGENTS.md` synced.
- **Evidence boundary**: `xhigh` is diligent enough to manually recover truncated `AGENTS.md` tails and brute-force scan 20 unindexed docs to pass 9/9; results apply to this model/host/20-doc fixture (`N=3`), not as a universal claim.

---

## How It Compares

| Approach / Notable Projects | Strength | Trade-off vs. Tiny Context |
| --- | --- | --- |
| **Single flat `AGENTS.md` / ad-hoc `docs/`** | Zero setup; best for tiny repos (≤ 4–5 short docs) | Bloats past 24 KB truncation caps, burns startup tokens, or forces blind scanning across `docs/` |
| **Memory Bank** (Cline / Roo pattern) | Familiar 6-file plain Markdown baseline | Mixes volatile task progress (`activeContext`/`progress`) into project memory; no `owns` routing or cap degradation |
| **Rule syncers** (`rulesync`, `agentsync`) | Compiles one rule source across 20+ vendor filenames | Complementary: syncs host rule formats, but does not own modular on-demand memory, `owns` globs, or write-quality checks |
| **Background hook / DB memory** (`claude-mem`, `beads`) | Automated SQLite/Chroma session capture (`claude-mem`) or Dolt task graphs (`beads`) | Requires DB/daemon/hooks or host lock-in; less transparent than Git PR-reviewed Markdown for settled invariants |
| **Spec / workflow kits** (`spec-kit`, `OpenSpec`, `BMAD`) | Full Constitution → Spec → Proposal → Plan → Tasks lifecycle | Heavy process ceremony accumulating per-feature artifacts; Tiny Context keeps only settled durable facts |
| **Personal PKM / Graph MCP** (`Obsidian`, `basic-memory`) | Great personal cross-project vault & `[[wikilinks]]` (you can still edit `project_context/` in Obsidian) | Built for cross-project accumulation rather than narrow repo scope, `owns` routing, or size budgets |
| **Code structure / Docs / RAG** (`Serena`, `Context7`, LSP, RAG) | Symbol maps (`.serena`), live library docs (`Context7`), and massive wiki search | Complementary: code/LSP owns code-recoverable symbols and RAG owns huge corpora; Tiny Context owns must-not-miss repo invariants |

See the full [Comparison Guide](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/comparison.md) and [FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md).

---

## Documentation

| Topic | Guide |
| --- | --- |
| Multi-tool setup (Antigravity, Claude Code, Codex, Cursor, Gemini CLI, OpenCode) | [Agent Surface Recipes](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/agent-surface-recipes.md) |
| Adopting an existing repository | [Adopt Existing Repo](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/adopt-existing-repo.md) |
| Full comparison & FAQ | [Comparison](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/comparison.md) · [FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md) |
| Design principles & product spec | [Design Principles](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/DESIGN_PRINCIPLES.md) · [Product Spec](https://github.com/Seven128/project-tiny-context-harness/blob/main/PROJECT_SPEC.md) |
| Referencing design prototypes (`ty-context-controlling-source`) | [Design Resources Guide](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/design-resources.md) |
| Benchmarking & evidence boundary | [Benchmarking & Evidence](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/benchmarking.md) |
| Release history & migrations | [Changelog](https://github.com/Seven128/project-tiny-context-harness/blob/main/CHANGELOG.md) · [Migration Notes](https://github.com/Seven128/project-tiny-context-harness/blob/main/packages/ty-context/migrations/README.md) |
| Optional companion workflow skills | [project-workflow-skills](https://github.com/Seven128/project-workflow-skills) |

---

<details>
<summary><strong>Advanced Maintenance, Safe File Transactions, Upgrading & Source Development</strong></summary>

<br />

- **Source version**: `0.17.0` | **Schema**: `5` (`upgrade-required` from schema 4)

### Safe File Maintenance & Sync

```sh
# Create, register, and move Context files with dry-run previews and recoverable journals
npx --no-install ty-context context create --path project_context/payments.md --role domain
npx --no-install ty-context context register --path project_context/payments.md --role domain --summary "Payment boundaries" --owns "src/payments/**" [--routing path|topic-only] [--apply]
npx --no-install ty-context context move --from project_context/payments.md --to project_context/billing.md [--apply]
npx --no-install ty-context context transaction status|complete|rollback

# Refresh the AGENTS.md managed contract and auto-bounded inline Context Map without touching your prose
# (Set `inline_index: false` in .agent/config.yaml to stay in 3-layer mode)
npx --no-install ty-context sync

# Strict hazard check, JSON output, or custom footprint thresholds
npx --no-install ty-context doctor [--strict] [--json] [--context-total-soft-budget <bytes>] [--context-total-warning-budget <bytes>] [--context-file-soft-budget <bytes>] [--on-demand-file-soft-budget <bytes>] [--context-match-soft-budget <bytes>]
```

- **Recoverable file mutations**: `register` and `move` dry-run by default; `--apply` uses path-safety checks, CAS byte comparisons, lossless manifest patching, and recoverable `context-mutation-journal-v3` journals (recovery-compatible with `context-mutation-journal-v2`; unrecognized `pre-v2` journals require manual recovery with a matching old version; no `--force` bypass; multi-file writes are recoverable rather than claimed to be physically atomic).
- **Explicit local design/spec pointers**: declare local UTF-8 dependencies inside Context docs via `<!-- ty-context-controlling-source domain="product|technical|design|acceptance|external" path="docs/api.md" -->` and verify them with `validate-context`.
- **Offline fallback**: all discovery commands also support `--json` (`--default`, `--index`, `--query`, `--with-defaults`, `context inspect <path>`). Invalid manifests exit non-zero—a failed query is reported as incomplete, never silently empty.

### Upgrading from 0.13.x (Companion Workflow Skills Decoupled)

In `0.14.0`, cross-project workflow skills (`solution-research`, `design-resource`, `durable-goal`, `development-execution`, `handoff`) moved to the standalone global plugin repository [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills).

- `ty-context skill` is retired in `0.14.0` and exits non-zero with migration guidance.
- Upgrading from `0.13.x` is `sync-only`: `init`, `sync`, and `upgrade` **never delete** any existing project skills directory.

### Explicit Schema-4 Upgrade (`<= 0.11.0`)

```sh
npx --no-install ty-context upgrade --check
# Stop old host sessions before acknowledging this precondition:
npx --no-install ty-context upgrade --sessions-stopped
```

Automatic retirement supports the pinned schema-4 (`0.11.0`) baseline, preserves exact normalized default body paths, backs up planned edits under `tmp/ty-context/upgrade-backups`, and retires Long-Task, DSA/DRA, role workflows, and legacy gates. Settle pending schema-4 Context transactions with the compatible **0.11.0** CLI before upgrading, and start a fresh host session afterward. Details: [migrations/README.md](https://github.com/Seven128/project-tiny-context-harness/blob/main/packages/ty-context/migrations/README.md).

### Temporary Exports & Contributor Verification

- Temporary redacted exports: `npx --no-install ty-context export-context --help` (writes under `tmp/ty-context/context-exports/**`).
- For an unreleased checkout, build and install its local tarball rather than assuming the published package matches source.
- Repository verification: `npm ci`, `npm run build --workspace project-tiny-context-harness`, `npm test`, `node packages/ty-context/dist/cli.js package sync-source`, `node packages/ty-context/dist/cli.js package check-source`.

</details>

---

<div align="center">
  If Tiny Context helps keep your coding-agent sessions grounded, consider starring the repo or sharing what durable facts your agents kept rediscovering in <a href="https://github.com/Seven128/project-tiny-context-harness/discussions">Discussions</a>.
</div>
