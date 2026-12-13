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
  <a href="#quick-start">Quick Start</a> ·
  <a href="#everyday-commands">Commands</a> ·
  <a href="#examples">Examples</a> ·
  <a href="#how-it-works-under-the-hood">How It Works</a> ·
  <a href="#how-it-compares">Comparison</a> ·
  <a href="https://github.com/Seven128/project-tiny-context-harness/blob/main/README.zh-CN.md">Chinese (Simplified)</a>
</p>

</div>

---

## What Is Tiny Context?

**Tiny Context** is a tiny plain-text file layout (plus an optional CLI) that keeps your project's non-code knowledge—goals, "do not touch" boundaries, key decisions, and test commands—inside Git so every new **Claude Code, Codex, Cursor, Antigravity, Gemini CLI, or OpenCode** session stays on track without bloating `AGENTS.md`.

Instead of stuffing everything into one giant rules file or running a vector database, your repo simply looks like this:

```text
your-repo/
├── AGENTS.md                        # Compact (~820t contract) startup guide + auto-bounded Context Map shared by all coding agents
└── project_context/
    ├── global.md                    # Project goals, non-goals, and core verification commands
    ├── context.toml                 # Optional map: which doc covers which code folder
    └── payments.md                  # Optional module doc — loaded only when touching src/payments/**
```

- **Plain Markdown + TOML in Git**: works offline, zero database, zero background daemon, zero LLM API calls.
- **Tool-neutral**: one shared memory folder across coding agents, teams, and CI (and you can edit the Markdown in any IDE—or even Obsidian).
- **Optional CLI (`ty-context`)**: finds which docs cover a file or `git diff`, checks broken paths, and warns when your startup docs get too large.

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

## How It Works (Under the Hood)

Tiny Context splits project memory into 4 layers by change frequency so fresh sessions read only what a task touches:

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-light.svg" />
  <img alt="Tiny Context Progressive Loading L0 to L3 Architecture" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" width="100%" />
</picture>
</div>

| Layer | File | When it's loaded | What goes here |
| --- | --- | --- | --- |
| **L0 + L1 (2-layer default)** | `AGENTS.md` (managed block + auto-synced Context Map) | Always (~820t contract + folded static `owns` map within `12 KB` map / `20 KB` `AGENTS.md` caps) | Short read/write contract + 1-hop static directory derived from `context.toml` (auto-steps down `full → core → compact → outline` before pure 3-layer fallback) |
| **L1 (source of truth)** | `project_context/context.toml` | Source for `sync`, `doctor`, and `context for` | Canonical map binding code folder globs (`owns`), optional `routing = "topic-only"` cross-cutting docs, and 1-line summaries to owning docs |
| **L2** | `project_context/**/*.md` | Only default + matched module docs | Irreducible non-code intent, non-goals, decision rationale with deletion conditions, boundaries, test entrypoints |
| **L3** | Code, types, checks, design specs | On demand via `grep`/read while coding | Exact implementation values, mechanical invariants (shared constants/types/assertions), adopted design prototypes |

### Mapping Code Folders to Docs (`project_context/context.toml`)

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

> **Scale-proportional loading**: For small repos (3–5 docs under 16 KB), keep them in defaults and read in one turn (no inline map is emitted). For medium repos (~10–50+ docs), `ty-context sync` defaults to **2-layer mode (`inline_index: "auto"`)**, embedding a static Context Map (paths, single-level brace-folded `owns`, and 1-line summaries—no volatile byte counts) into `AGENTS.md` so agents jump straight to the right module in 1 hop instead of paying an extra lookup round-trip or forgetting to check `context.toml`. Before crossing the `12 KB` map (~3k token break-even envelope) or `20 KB` `AGENTS.md` safety cap (4 KB below Antigravity's 24 KB truncation limit), `sync` degrades deterministically across observable tiers—`full` → `core` (deferring low-frequency unowned `verification`/`deployment` runbooks behind one folder-grouped pointer line to `context.toml`) → `compact` (trimming verbose summary tails to 72 characters while keeping every path and `owns` intact) → `outline` (keeping a compact ~1 KB coarse signpost of top-level owned code prefixes with doc counts and cross-cutting topic paths for guided 3-layer lookup)—and only omits the block for **pure 3-layer lookup** if even `outline` overflows (or when `inline_index: false`). Use `grep`/code-search for code-recoverable symbols and RAG for massive enterprise wikis ([full trade-offs & FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)).

### Key Features

1. **Size, readability, and routing health**: keeps startup and on-demand memory readable—`AGENTS.md` stays compact (~820t contract + auto-bounded Context Map with single-level `owns` prefix folding guarded at **12 KB / 20 KB** ahead of the **24 KB** host cap, plus `< 1 KB` headroom warnings), and `doctor` (including `--json` / `--strict`) watches advisory soft budgets on default docs (**6 KB** per file, **16 KB** total), active on-demand docs (**24 KB** per file with a **45 KB** single-read truncation warning, **32 KB** multi-owner match sets with per-file and shared-ancestor breakdowns), `owns`-less constraint nodes (respecting explicit `routing = "topic-only"` repo-wide docs), catch-all or stale `owns`, `archive` isolation (flagging residual `owns`), intra-`project_context/**` broken links/`#anchor`s, inline Context Map drift, and config shadowing (`AGENTS.override.md` / `GEMINI.md`), while `context for` flags oversized matches and broad-fallback or unowned edited paths.
2. **Only what code cannot show—without turning Context into code comments**: enforce mechanical invariants in executable code (shared constants, types, lint, or tests) and let `grep` own code flows, symbol lists, and exact constants. Store in Context only durable code-invisible facts—rejected alternatives (e.g., skipping a cache after a stale-read bug), hidden runtime/build/platform traps (e.g., unwrapped virtualization nodes or closure retention), soft-target vs. hard-cap intent, non-goals, and tradeoffs with deletion conditions—written as self-contained prose for zero-context sessions (never compressed into cryptic shorthand, never migrated or duplicated into code comments, and revised in place rather than appended by date).
3. **Auto-bounded tiered 2-layer → 3-layer progressive loading**: 95%+ of module body prose stays strictly on-demand so editing Module A never loads Modules B–Z; medium repos get 1-hop direct reading from `AGENTS.md`, while larger repos step down deterministically across `full → core → compact → outline` (keeping code-owner recall and coarse directory signposts intact) before falling back to pure 3-layer lookup with zero migration.
4. **Lightweight**: starts with just 4 plain-text files in Git—no vector database, no background daemon, no LLM calls, optional CLI, and zero lock-in to any single editor or coding agent.

> Note: `validate-context` and `doctor` check structure and size budgets only—tests, CI, and human review still own code correctness, and we make no unverified speedup claims ([evidence boundary](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/benchmarking.md)).

---

## How It Compares

| Approach | Strength | Trade-off vs. Tiny Context |
| --- | --- | --- |
| **Single `AGENTS.md` / `docs/`** | Zero setup for tiny repos | Bloats quickly past 10–24 KB, burns startup tokens, or lacks deterministic path-to-doc routing |
| **Obsidian / Notion (with or without MCP)** | Great personal cross-project vault & GUI (you can even edit `project_context/` in Obsidian) | Built to accumulate across projects rather than enforce narrow repo scope, `owns` routing, size budgets, or tool-neutral CI checks |
| **IDE-specific rules** (`CLAUDE.md`, `.cursor/rules`, `GEMINI.md`) | Native auto-injection per tool | Tied to one vendor; duplicates drift immediately when mixing tools |
| **Heavy spec / workflow kits** | Full PRD → Plan → Task templates | High authoring/maintenance ceremony; accumulates per-task artifacts |
| **Code search / LSP / RAG / MCP memory** | Essential for huge codebases, enterprise wikis, and open-ended search | Complementary: RAG trades deterministic recall for bounded lookup over huge corpora, while Tiny Context guarantees must-not-miss repo invariants |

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

- **Source version**: `0.16.1` | **Schema**: `5` (`upgrade-required` from schema 4)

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

# Strict budget check, JSON output, or custom soft budgets
npx --no-install ty-context doctor [--strict] [--json] [--context-file-soft-budget <bytes>] [--context-total-soft-budget <bytes>] [--on-demand-file-soft-budget <bytes>] [--context-match-soft-budget <bytes>]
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
