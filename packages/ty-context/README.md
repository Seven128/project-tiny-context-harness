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
  <a href="#30-second-quick-start">Quick Start</a> ·
  <a href="#how-it-works-progressive-loading-l0--l3">How It Works</a> ·
  <a href="#see-real-examples-no-install-needed">Examples</a> ·
  <a href="#how-it-compares">Comparison</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="https://github.com/Seven128/project-tiny-context-harness/blob/main/README.zh-CN.md">Chinese (Simplified)</a>
</p>

</div>

---

## Why Tiny Context?

Coding agents are strong inside one thread, but every fresh session hits the same three failure modes:

- **Bloated `AGENTS.md` / `CLAUDE.md`**: stuffing architecture, module rules, and edge cases into one file eats startup tokens and risks host truncation caps (e.g., 24 KB).
- **Repeated rediscovery**: every new chat forgets your non-goals, ownership boundaries, settled trade-offs, and exact verification commands.
- **Drifting per-tool rules**: duplicating project facts across `.cursor/rules`, `CLAUDE.md`, `GEMINI.md`, and `.codex` falls out of sync immediately.

**Tiny Context** solves this with four linked mechanisms—all in plain Markdown + TOML files in Git, with **no vector database, no background daemon, no LLM calls, and no workflow lock-in**:

- **Narrow content scope**: holds only settled, non-code facts from one repo's R&D lifecycle (goals, non-goals, decision rationale, design-resource pointers, boundaries, test entrypoints—never cross-project notes or task logs), keeping the corpus small enough to enumerate module ownership cheaply.
- **Progressive L0–L3 read/write**: a ~500-token `AGENTS.md` startup contract plus deterministic `owns` path routing (`context.toml` + `context for` / `--git-diff`) so agents load only matching owners and know which single file to update.
- **Explicit footprint discipline**: `doctor` guards startup/default soft budgets (6 KB/file, 16 KB default total, 24 KB `AGENTS.md` cap alert) and `validate-context` checks structural paths and collisions.
- **Lightweight & tool-neutral**: 4 plain Git files on init, works offline across **Claude Code, Codex, Cursor, Antigravity, Gemini CLI, OpenCode, Cline, and Roo**, and leaves you free to edit the Markdown in any IDE—or even Obsidian.

<div align="center">
  <img src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/demo-terminal.gif" alt="Tiny Context v0.14.0 CLI walkthrough: init, context list --index, context for, doctor" width="840" />
</div>

---

## 30-Second Quick Start

Requires **Node.js 24+**. Install as a dev dependency and initialize:

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
```

Plain `init` creates **only 4 files**—no skills, hooks, Makefiles, CI pipelines, or workflow gates are forced into your repo:

```text
.agent/config.yaml            # Harness metadata (schema 5)
AGENTS.md                     # ~505-token managed startup contract (2,021 bytes)
project_context/context.toml  # Optional L1 routing map (areas, summary, owns)
project_context/global.md     # Project goals, non-goals, and core entrypoints
```

### Match Your Repo & Coding Agent

```sh
# Adopting an existing repository
npx --no-install ty-context init --adopt

# Optional: pick your preferred harness folder for config.yaml (memory stays shared in project_context/**)
npx --no-install ty-context init --harness-folder .agents    # Antigravity (AGY)
npx --no-install ty-context init --harness-folder .claude    # Claude Code
npx --no-install ty-context init --harness-folder .codex     # Codex
npx --no-install ty-context init --harness-folder .cursor    # Cursor
npx --no-install ty-context init --harness-folder .gemini    # Gemini CLI
npx --no-install ty-context init --harness-folder .opencode  # OpenCode / Cline / Roo
```

### Non-Node Repo or Want Zero Dependencies?

Tiny Context is **a plain-file Git convention first, and an optional CLI second**—you do not have to add `package.json` to a Python, Go, Rust, or Java repository:

- **Zero-install offline protocol**: keep `AGENTS.md`, `project_context/global.md`, and `project_context/context.toml` in Git; any coding agent can read them directly with no CLI installed.
- **One-off CLI checks without touching `package.json`**: run structural checks, token-budget diagnostics, or git-diff owner routing on demand via `npx`:

```sh
npx --yes project-tiny-context-harness validate-context
npx --yes project-tiny-context-harness doctor
npx --yes project-tiny-context-harness context for --git-diff
```

> **Try it in your next fresh chat**: fill 5–10 lines of real goals, boundaries, and test commands into `project_context/global.md`, then start a new agent session and ask:
>
> ```text
> Read AGENTS.md and project_context/**, then summarize our goals, non-goals, boundaries, and validation commands before proposing any code change.
> ```

---

## How It Works: Progressive Loading (L0 → L3)

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-light.svg" />
  <img alt="Tiny Context Progressive Loading L0 to L3 Architecture" src="https://raw.githubusercontent.com/Seven128/project-tiny-context-harness/main/docs/assets/architecture-dark.svg" width="100%" />
</picture>
</div>

| Layer | Surface | Footprint & Change Rate | Purpose |
| --- | --- | --- | --- |
| **L0** | `AGENTS.md` managed block | ~500 tokens · rarely changes | Context read/write contract, first-principles & evidence calibration, authorization boundaries |
| **L1** | `project_context/context.toml` | Compact map · topology changes | Deterministic routing via `areas`, `summary`, and `owns` path globs |
| **L2** | `project_context/**/*.md` | Loaded per hit · settled decisions | Goals, non-goals, boundaries, confirmed decisions with rationale, test entrypoints |
| **L3** | Code, tests & controlling sources | Loaded on demand · every iteration | Exact implementation values, API contracts, adopted design prototypes |

### Deterministic Discovery (CLI Optional, Offline-First)

Here is actual output measured directly on this repository:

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

When an agent is about to edit `packages/ty-context/src/lib/init.ts`, deterministic routing resolves **only the 2 owning docs (~1,025 tokens out of ~4,296 total — 24%)** with zero embeddings or keyword guessing:

```sh
$ npx --no-install ty-context context for packages/ty-context/src/lib/init.ts
Matched Context owners (2):
  project_context/areas/harness-package/contracts/package-managed-surfaces.md [on-demand; owns:packages/ty-context/src/lib/init.ts] (~558t) — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
  project_context/areas/harness-package.md [default; area_root:packages/ty-context] (~467t) — Package CLI scope, schema-5 maintenance boundaries, and distribution ownership
```

Every discovery command also supports `--json` (`--default`, `--index`, `--query`, `--with-defaults`, `context inspect <path>`). Before committing or opening a PR, you can also route directly from your current git diff to see which Context owners might need a quick check:

```sh
npx --no-install ty-context context for --git-diff        # working tree + untracked changes
npx --no-install ty-context context for --staged          # staged changes (great for pre-commit)
npx --no-install ty-context context for --base main       # branch changes against a base ref (great for CI/PR)
```

Without the CLI, agents and humans simply read `project_context/global.md` and `project_context/context.toml` directly. Invalid manifests exit non-zero—a failed query is always reported as incomplete, never silently empty.

### Minimal `project_context/context.toml` Example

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
triggers = ["payment recovery"]
```

Write `summary` as **scope** (what the doc owns), not volatile details, and bind `owns` to **directory/module prefixes** so routine edits never churn L1 metadata. For small repos (a few docs well under the 16 KB default budget), keep them in defaults and read in one turn instead of adding extra tool-call hops; split into `on-demand` + `owns` once module docs grow, and keep massive enterprise wikis or open-ended search in RAG/code-search ([trade-offs & FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md#doesnt-layered-discovery-add-extra-tool-calls-and-cost-more-tokens)).

---

## See Real Examples (No Install Needed)

Browse working setups directly on GitHub:

- **Dogfooded on this repository**: [AGENTS.md](https://github.com/Seven128/project-tiny-context-harness/blob/main/AGENTS.md) · [project_context/global.md](https://github.com/Seven128/project-tiny-context-harness/blob/main/project_context/global.md) · [project_context/context.toml](https://github.com/Seven128/project-tiny-context-harness/blob/main/project_context/context.toml)
- **Standalone sample repo**: [examples/minimal-context-sample/](https://github.com/Seven128/project-tiny-context-harness/tree/main/examples/minimal-context-sample) — a minimal issue-labeling service showing how a fresh session recovers a "suggestion only, never mutate GitHub labels" boundary ([walkthrough](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/examples/fresh-agent-recovery.md)).

---

## How It Compares

| Approach | What it owns | Where Tiny Context fits |
| --- | --- | --- |
| **`AGENTS.md` alone** | Startup instructions and hard rules | Keeps `AGENTS.md` at ~500 tokens and moves durable facts into routed, single-owner files under `project_context/**`. |
| **Tool-specific rules** (`CLAUDE.md`, `.cursor/rules`, `GEMINI.md`) | Per-IDE / per-host preferences | One shared, tool-neutral memory layer in Git; host files stay thin pointers instead of drifting copies. |
| **Spec-first & workflow kits** | Phased plans, roles, task trackers | Complementary. Tiny Context stores settled durable facts—never sprint backlogs, role ceremonies, or task progress. |
| **Code search / LSP / RAG / MCP memory** | Symbols, retrieval, runtime indexes | Complementary. Tiny Context stores human intent, non-goals, and "do not touch" boundaries that code alone cannot explain—offline and zero-infra. |
| **Personal PKM (Obsidian, Notion)** | Cross-project notes, research, divergent linking | Complementary. Great human vault (you can even open `project_context/` in Obsidian to edit), but built to accumulate across projects rather than enforce single-repo scope, `owns` routing, size budgets, or tool-neutral CI checks. |

See the full [Comparison Guide](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/comparison.md) and [FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md).

### What Tiny Context Intentionally Is NOT

- **Not a workflow engine or role framework**: no mandatory phase gates, task state trees, or bundled role skills. (Cross-project workflow skills live in the optional standalone companion repo [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills).)
- **Not a database or daemon**: only 4 lightweight pure-JS parser dependencies, zero background services, zero network calls at read time.
- **Not a substitute for tests or review**: `validate-context` and `doctor` verify *structural recoverability*, never factual truth, model compliance, or code correctness. Nor do we claim unverified speedup benchmarks ([benchmarking & evidence boundary](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/benchmarking.md)).

---

## Safe Maintenance, Validation & Doctor

```sh
# Create, register, and safely rename/move Context files (dry-run by default)
npx --no-install ty-context context create --path project_context/payments.md --role domain
npx --no-install ty-context context register --path project_context/payments.md --role domain --summary "Payment boundaries" --owns "src/payments/**" [--apply]
npx --no-install ty-context context move --from project_context/payments.md --to project_context/billing.md [--apply]
npx --no-install ty-context context transaction status|complete|rollback

# Refresh only the AGENTS.md managed block without touching your prose
npx --no-install ty-context sync

# Structural validation & footprint diagnostics
npx --no-install ty-context validate-context
npx --no-install ty-context doctor [--strict] [--context-file-soft-budget <bytes>] [--context-total-soft-budget <bytes>]
```

- **Recoverable file mutations**: `register` and `move` dry-run by default; `--apply` uses path-safety checks, CAS byte comparisons, lossless manifest patching, and recoverable `context-mutation-journal-v3` journals (recovery-compatible with `context-mutation-journal-v2`; unrecognized `pre-v2` journals require manual recovery with a matching old version; no `--force` bypass; multi-file writes are recoverable rather than claimed to be physically atomic).
- **Structural validation (`validate-context`)**: verifies manifest syntax, registered/default paths, `owns` path safety, Unicode NFC and case-fold collisions, symlink boundaries, front-matter consistency, and explicit local dependencies (`<!-- ty-context-controlling-source domain="product|technical|design|acceptance|external" path="docs/api.md" -->`).
- **Footprint & shadowing alerts (`doctor`)**: reports advisory default-footprint budgets (**6 KB** per default file and **16 KB** total default body, with estimated tokens) plus observable startup risks (`AGENTS.md` > 24,000 bytes, `AGENTS.override.md`, coexisting `GEMINI.md`).

---

## Documentation

| Topic | Guide |
| --- | --- |
| Multi-tool setup (Antigravity, Claude Code, Codex, Cursor, Gemini CLI, OpenCode) | [Agent Surface Recipes](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/agent-surface-recipes.md) |
| Adopting an existing repo | [Adopt Existing Repo](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/adopt-existing-repo.md) |
| Comparison & FAQ | [Comparison](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/comparison.md) · [FAQ](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/faq.md) |
| Design specs & architecture rationale | [Product Spec](https://github.com/Seven128/project-tiny-context-harness/blob/main/PROJECT_SPEC.md) · [Design Principles](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/DESIGN_PRINCIPLES.md) |
| Referencing design prototypes (`ty-context-controlling-source`) | [Design Resources Guide](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/design-resources.md) |
| Evidence & benchmark boundary | [Benchmarking & Evidence](https://github.com/Seven128/project-tiny-context-harness/blob/main/docs/benchmarking.md) |
| Release history & migrations | [Changelog](https://github.com/Seven128/project-tiny-context-harness/blob/main/CHANGELOG.md) · [Migration Notes](https://github.com/Seven128/project-tiny-context-harness/blob/main/packages/ty-context/migrations/README.md) |
| Optional companion workflow skills | [project-workflow-skills](https://github.com/Seven128/project-workflow-skills) |

---

<details>
<summary><strong>Upgrading from 0.13.x / Schema 4, Temporary Exports & Source Development</strong></summary>

<br />

- **Source version**: `0.14.1` | **Schema**: `5` (`upgrade-required` from schema 4)

### Upgrading from 0.13.x (Companion Workflow Skills Decoupled)

In `0.14.0`, cross-project workflow skills (`solution-research`, `design-resource`, `durable-goal`, `development-execution`, `handoff`) were decoupled into the standalone global plugin repository [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills) so business repositories keep only repo-bound memory and optional thin `.agents/workflow/<skill>.md` adapters.

- `ty-context skill` is retired in `0.14.0` and exits non-zero with migration guidance.
- Upgrading from `0.13.x` is `sync-only`: `init`, `sync`, and `upgrade` **never delete** any existing project skills directory.

### Explicit Schema-4 Upgrade (`<= 0.11.0`)

```sh
npx --no-install ty-context upgrade --check
# Stop old host sessions before acknowledging this precondition:
npx --no-install ty-context upgrade --sessions-stopped
```

Automatic retirement supports the pinned schema-4 (`0.11.0`) baseline, preserves exact normalized default body paths, backs up planned edits under `tmp/ty-context/upgrade-backups`, and retires Long-Task, DSA/DRA, role workflows, and legacy gates. Settle pending schema-4 Context transactions with the compatible **0.11.0** CLI before upgrading, and start a fresh host session afterward. Full details: [migrations/README.md](https://github.com/Seven128/project-tiny-context-harness/blob/main/packages/ty-context/migrations/README.md).

### Temporary Exports & Contributor Verification

- Temporary redacted exports: `npx --no-install ty-context export-context --help` (writes under `tmp/ty-context/context-exports/**`).
- For an unreleased checkout, build and install its local tarball rather than assuming the published package matches source.
- Repository verification: `npm ci`, `npm run build --workspace project-tiny-context-harness`, `npm test`, `node packages/ty-context/dist/cli.js package sync-source`, `node packages/ty-context/dist/cli.js package check-source`.

</details>

---

<div align="center">
  If Tiny Context helps keep your coding-agent sessions grounded, consider starring the repo or sharing what durable facts your agents kept rediscovering in <a href="https://github.com/Seven128/project-tiny-context-harness/discussions">Discussions</a>.
</div>
