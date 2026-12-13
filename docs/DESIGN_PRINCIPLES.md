# Tiny Context Design Principles

This document explains **why** Tiny Context is shaped the way it is: its core thesis, underlying engineering principles, hard boundaries and the lessons distilled from retired heavy mechanisms. For the concise product specification, see [`PROJECT_SPEC.md`](../PROJECT_SPEC.md).

## 1. Core Thesis: Fresh-Session Memory, Not Process Choreography

Modern coding agents are capable inside one focused thread; the recurring failure happens when a **fresh session** starts without the project-specific intent, non-goals, ownership boundaries, confirmed trade-offs and validation entrypoints established in earlier work.

Keeping all of that inside a single `AGENTS.md` breaks down quickly: startup instructions turn into a noisy grab bag of permanent rules, task logs and checklists, and can hit host per-file truncation caps (such as Antigravity's 24,000-byte limit). Conversely, turning ordinary engineering into a machine-enforced workflow adds ceremony faster than it prevents defects.

Tiny Context therefore stays narrow, owning only two responsibilities:

1. **Durable project memory (`project_context/**`)**: plain-text, repo-native, offline-readable facts held by clear single owners and routed by an optional sparse manifest (`project_context/context.toml`).
2. **One short development contract (`AGENTS.md` managed block)**: an automatically applicable set of engineering obligations that requires no role workflow, task state machine or completion Gate.

Those two surfaces rest on one tight causal chain of four mechanisms:

- **Narrow content scope (code enforces mechanics, Context keeps irreducible intent)**: prefer enforcing mechanical invariants in code—shared constants, types, linters, build assertions, or tests—and let `grep`/code-search locate symbols and implementation details. Record in `project_context/**` only settled, non-code facts from one repository's R&D lifecycle (goals, non-goals, unknown-unknown pitfalls, tradeoffs with deletion conditions, operational entrypoints), keeping code and Context decoupled. Because scope stays narrow, the corpus naturally remains small enough (a few to a few dozen files) to map module ownership cheaply.
- **Auto-bounded 2-layer → 3-layer progressive reading**: keep module body text (95%+ of Context) strictly on-demand while automatically inlining only the compact static routing directory (`context.toml` → `AGENTS.md`) when it stays safely below host truncation limits, degrading seamlessly back to 3-layer lookup as a repo outgrows that envelope.
- **Explicit footprint and routing discipline**: nonblocking `doctor`, `context inspect`, and `context for` advisories curb silent bloat (both default and on-demand reading windows), flag `owns` routing blind spots and inline-map drift, and warn on host startup overrides—without turning prose health into rigid workflow gates.
- **Lightweight & tool-neutral**: plain Git files with an optional CLI—zero vector DB, zero daemon, no lock-in to a specific editor (you can even edit `project_context/**` in Obsidian or any IDE) or coding-agent host.

## 2. Epistemic Separation

A reliable repository memory depends on keeping four kinds of information distinct:

| Surface | What it owns | What it must never impersonate |
| --- | --- | --- |
| **Durable Context** (`project_context/**`) | Irreducible non-code meaning: goals, non-goals, ownership, dependency/lifecycle/budget boundaries, confirmed decisions with prevented cost and reassessment/deletion conditions, repeatable entrypoints. | Code restatements, mechanical invariants enforceable via shared constants/types/checks, task progress, run logs, or proof of correctness. |
| **Implementation** (code, types, checks) | Current behavior, exact values, and mechanical invariants (shared caps/constants, type boundaries, lint, payload assertions)—discovered via `grep`/code-search rather than copied into Context. | Authority to silently rewrite user or project requirements when code disagrees. |
| **Verification** (tests & runtime observations) | Only what was actually executed and observed on the current candidate. | Structural validation, installed instructions, static previews, historical CI, design adoption or subagent summaries. |
| **Task Material** (conversation, temporary exports, optional handoffs) | Ephemeral plans, investigation notes, intermediate evidence and unfinished status. | A second durable source of truth inside `project_context/**`. |

## 3. Minimal Default Footprint and Bounded Discovery

- **Small by default, layered by change rate**: plain `init` creates only `AGENTS.md`, `<harness-root>/config.yaml`, `project_context/global.md` and `project_context/context.toml`. Keep surfaces separated by abstraction and change rate: `AGENTS.md` holds the universal compact contract (~2.5 KB) plus—when on-demand nodes exist and fit within safety caps—the auto-synced static Context Map derived from `context.toml`; `project_context/context.toml` remains the single canonical routing source (`summary` + `owns` prefixes/globs, queried via `context list --index` or `context for <path>`); `project_context/**/*.md` holds durable intent per single owner; code and external controlling sources hold implementation details. Schema 5 defaults only to `global.md` plus explicit project selections (`default_files` without child traversal, default Areas, or `read_policy = "default"` nodes with transitive `default_children`). Architecture, Areas, verification docs and design resources are all opt-in.
- **2-layer inline map vs. 3-layer lookup trade-off**: embedding the compact static Context Map in `AGENTS.md` (`inline_index: "auto"`, default) makes a deliberate, bounded trade-off: **it pays a small always-on prefix cost (~500–1,500 cached tokens) on sessions that do not read module Context, in order to eliminate an entire serial lookup round-trip (saving prefix/output tokens and latency) on active coding sessions AND sharply reduce pull-based recall misses** (agents see the full `owns` directory before their first tool call). Because module bodies (95%+ of total Context) remain strictly on-demand, horizontal module isolation is preserved. Keeping only static `context.toml` metadata (no volatile byte/token counts) prevents `AGENTS.md` churn during prose edits, while the 12 KB map / 20 KB `AGENTS.md` safety caps automatically degrade large repositories back to 3-layer lookup before approaching host truncation limits (e.g., Antigravity's 24 KB cap), with `inline_index: false` available as an explicit opt-out.
- **Offline-first and tool-neutral**: `ty-context context list --default`, `--index`, and `context for <path>` assist discovery, but plain files remain directly readable without installing a CLI over the network or tying memory to one agent vendor. Multiple hosts share one `AGENTS.md` + `project_context/**` instead of keeping per-tool copies.
- **Dependency-driven widening, not blind scanning**: agents start from defaults, locate owners deterministically from affected code paths (`areas.root` / `owns` in the Context Map or `context.toml`), and follow actual dependencies and controlling sources without waiting for trigger keywords. Reading adjacent areas or workspaces expands understanding, never authorization to edit them.
- **Scale-proportional retrieval (flat defaults vs. 2-layer vs. 3-layer vs. `grep` vs. RAG)**: match the retrieval mechanism to corpus size and recall failure modes:
  - *Small repos (3–5 docs within the 16 KB default soft budget)*: read defaults directly in one turn; `sync` emits no inline Context Map when there are no on-demand entries.
  - *Medium repos (~10–50 module docs, map `<= 12 KB` and `AGENTS.md <= 20 KB`)*: default **2-layer auto-inlined Context Map** gives 1-hop direct module loading without carrying 20k–100k tokens of unrelated module bodies across multi-turn sessions, while keeping deterministic Git-synced path routing.
  - *Large multi-domain repos (60+ docs or heavy `AGENTS.md` prose)*: automatic **3-layer fallback** keeps `AGENTS.md` compact (~2.5 KB) and routes via `context.toml` / `context for <path>` (or optional thin host path-hooks).
  - *Code lookup (`grep`/LSP) vs. Tiny Context vs. RAG*: on small-to-medium repos, `grep` beats RAG (zero index lag, exact matches, whole-file reading) and owns symbol/implementation discovery. Tiny Context complements `grep` by owning what `grep` cannot solve—non-code intent, non-goals, and *unknown-unknown* traps where a task prompt never mentions the pitfall keyword (which is why `owns` path routing beats keyword `triggers`). Use RAG (with hybrid retrieval/reranking) for massive unbounded corpora (hundreds/thousands of enterprise wikis or cross-repo postmortems), keeping Tiny Context strictly for must-not-miss repo invariants.
- **Single owner per durable fact and decoupled optimization boundaries**: keep sparse Areas/workspaces only where durable non-code facts exist; link to the owning document instead of repeating rules across files. Keep Context decoupled from code comments: enforce mechanical invariants in code first (shared constants, types, lint, or payload assertions), and place irreducible module performance, memory, lifecycle, and payload/budget constraints inside the `owns`-anchored module, runtime-host, or shared-contract Context owner—never in pathless global grab-bags or trigger-only islands that routine `context for <path>` edits skip. Revise and prune Context in place rather than appending dated changelogs (Git owns history), and record each constraint with **scope → prevented cost → reassessment or deletion condition** so future agents remain aware of *why* the optimization exists and can cleanly delete obsolete entries when requirements or platform limits change. Keep `doctor` soft budgets aligned with LLM reading cost (6 KB per default file / 16 KB total default body; 24 KB per on-demand file / 32 KB multi-owner match set / 45 KB single-read truncation warning).

## 4. Protected Implementation Freedom and Proportional Cost

- **Complexity scales depth, not ceremony**: the same short contract handles local fixes and complex cross-module work. Inside user scope and project constraints, the agent remains free to choose execution order, tools, decomposition, parallelism and local feedback cadence.
- **Proportional reuse and dependency discipline**: reuse suitable project/platform capabilities first; extract a shared unit when consumers must evolve together in one responsibility, not merely for superficial repetition; bound library/architecture investigations to material gaps and reuse confirmed decisions whose conditions still hold.
- **Cost admission bar and awareness over rigidity**: any addition to default guidance or CLI machinery must solve a recurring real problem, stay near-zero cost for small tasks, scale with risk, avoid parallel authority or hidden state, and fit an existing owner. Context constraints aim for *awareness* (knowing what cost a boundary prevents and when it can be removed) rather than rigid workflow gates; likewise, we deliberately do not gate Context retention on small-sample A/B task ablations, because low-frequency, high-severity invariants (such as preventing OOM or destructive production writes) rarely trigger in 1–2 ordinary benchmark tasks yet carry catastrophic failure cost.

## 5. Scoped Design Resources Outside Context

Visual and interactive design artifacts (sources, references, prototypes, assets, candidates) stay outside `project_context/**` (for example under `docs/design-resources/`). Existing page, component or feature Context owners record only the adopted entry, applicable scope (platform, region, theme, state), confirmed decisions and authority boundaries, optionally declared with `<!-- ty-context-controlling-source domain="design" path="..." -->`.

- **Candidate ≠ Preferred direction ≠ Adopted requirement**: adoption is explicit and scoped; partial adoption replaces only its scope and preserves remaining valid references.
- **Preserve non-visual authority**: visual references never silently override business, data, accessibility or platform constraints; stale rules never silently negate an authorized design change.
- **Separate implementation from authoring**: ordinary UI fixes reuse existing adopted resources and compare actual target-runtime results without invoking a design generator or starting a new adoption cycle. Reusable cross-project design and R&D workflow skills belong in an independent global plugin (such as `project-workflow-skills`) with thin repo-local adapters, rather than being vendored into consumer repositories by Tiny Context.

## 6. Fail-Closed File Safety and Honest Recovery Boundaries

Because Tiny Context edits repository files directly, file maintenance preserves strict local safety invariants even though workflow orchestration is retired:

- **Canonical identity & path safety**: NFC-normalized UTF-8 keys, Unicode/case-fold collision detection, repository-bounded path resolution and refusal to follow symlinks or junctions outside the repository root.
- **Recoverable mutations**: mutual-exclusion maintenance locks (`tmp/ty-context`), current-byte/identity CAS comparisons, lossless TOML manifest patching and recoverable mutation journals (`context-mutation-journal-v3`, with `v2` parser compatibility).
- **Explicit honesty about filesystem limits**: multi-file replacements are *recoverable*, never claimed to be single-step atomic filesystem transactions. User prose, modified files, mixed configuration and unrelated worktrees are preserved.
- **Explicit semantic upgrades**: `sync` refreshes only supported managed startup blocks (the contract block and derived static Context Map within safety caps) without semantic migration; schema-4 retirement requires explicit `upgrade` against the pinned `0.11.0` baseline, preserving exact normalized default body path sets and requiring pending old transactions to settle via the compatible old tool first.

## 7. Lessons from Retired Schema-4 Machinery

Earlier versions (`<= 0.11.0`) explored a much heavier assurance architecture: Long-Task machine completion authority, exact Fact/Obligation universes, symbolic compact carriers, formal design-authority/preflight compilers, Level-4 ROI proofs, role workflows and source-line gates.

Schema 5 retired that machinery based on concrete engineering lessons:

1. **Process choreography has compounding total cost**: externalizing ordinary engineering into machine-checked phases, ledgers, compilers and multi-tier ROI governance demanded heavy authoring, maintenance and test overhead on every evolution.
2. **Mechanical closure cannot establish real-world truth**: structural digests, proxy checks, compiled handoffs and formal receipts could still diverge from undeclared user intent, real target-runtime behavior or actual model compliance.
3. **Appended specs rot quickly**: task-by-task delivery specs, dated amendment blocks and thousands of mechanical `<!-- ty-source-item -->` entries accumulated megabytes of unreadable prose that drifted from live code.

What proved durable—and was deliberately kept—is the smaller core: single-owner durable Context, epistemic separation of intent/code/evidence, scoped design adoption, bounded discovery, fail-closed file safety, exact default preservation during migration and narrow honest claims.

## 8. Spec Maintenance and Restraint Rules

Design principles and specifications remain valuable as the project evolves, provided they stay concise, accurate and restrained:

1. **Keep two fixed canonical spec files**: [`PROJECT_SPEC.md`](../PROJECT_SPEC.md) for current product scope/guarantees and this file (`docs/DESIGN_PRINCIPLES.md`) for enduring principles, trade-offs and lessons. Do not create a new spec document for each task, refactor or feature delivery.
2. **Edit in place, never append history**: when a design decision changes, revise the owning section directly instead of stacking dated amendment blocks or `<!-- ty-source-item -->` records. Rely on Git history for archival provenance.
3. **Record rationale, not inventories**: capture *why* (principles, trade-offs, invariants, reassessment triggers and concrete counterexamples). Do not duplicate code structure, CLI flag lists, test counts, benchmark logs or task progress.
4. **Condense retired mechanisms into lessons**: when a capability is retired, remove its obsolete specification text and preserve only the enduring lesson if it still informs current boundaries.
5. **Respect document roles**: keep agent startup recovery facts in `project_context/**`, user installation/CLI instructions in `README.md`, and design rationale here—link across owners instead of repeating the same explanation in multiple places.
