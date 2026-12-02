# Tiny Context Design Principles

This document explains **why** Tiny Context is shaped the way it is: its core thesis, underlying engineering principles, hard boundaries and the lessons distilled from retired heavy mechanisms. For the concise product specification, see [`PROJECT_SPEC.md`](../PROJECT_SPEC.md).

## 1. Core Thesis: Fresh-Session Memory, Not Process Choreography

Modern coding agents are capable inside one focused thread; the recurring failure happens when a **fresh session** starts without the project-specific intent, non-goals, ownership boundaries, confirmed trade-offs and validation entrypoints established in earlier work.

Keeping all of that inside a single `AGENTS.md` breaks down quickly: startup instructions turn into a noisy grab bag of permanent rules, task logs and checklists, and can hit host per-file truncation caps (such as Antigravity's 24,000-byte limit). Conversely, turning ordinary engineering into a machine-enforced workflow adds ceremony faster than it prevents defects.

Tiny Context therefore stays narrow, owning only two responsibilities:

1. **Durable project memory (`project_context/**`)**: plain-text, repo-native, offline-readable facts held by clear single owners and routed by an optional sparse manifest (`project_context/context.toml`).
2. **One short development contract (`AGENTS.md` managed block)**: an automatically applicable set of engineering obligations that requires no role workflow, task state machine or completion Gate.

Those two surfaces rest on one tight causal chain of four mechanisms:

- **Narrow content scope**: record only settled, non-code facts from one repository's R&D lifecycle (excluding cross-project notes and task progress). Because scope stays bounded, the corpus naturally remains small enough (a few to a few dozen files) to enumerate module ownership cheaply.
- **Progressive L0–L3 read/write**: cheap ownership enumeration (`owns` + `summary`) enables deterministic on-demand reading without vector search, and focused single-owner updates (`context for --git-diff`) when durable decisions change.
- **Explicit footprint discipline**: advisory `doctor` soft budgets on always-on L0 (`AGENTS.md` ~500 tokens / 24 KB cap warning) and default L2 files (6 KB per file / 16 KB total default body) curb silent bloat.
- **Lightweight & tool-neutral**: plain Git files with an optional CLI—zero vector DB, zero daemon, no lock-in to a specific editor (you can even edit `project_context/**` in Obsidian or any IDE) or coding-agent host.

## 2. Epistemic Separation

A reliable repository memory depends on keeping four kinds of information distinct:

| Surface | What it owns | What it must never impersonate |
| --- | --- | --- |
| **Durable Context** (`project_context/**`) | Intended meaning: goals, non-goals, ownership, dependency/lifecycle boundaries, confirmed decisions with rationale and reassessment conditions, repeatable entrypoints. | Code inventory, task progress, run logs or proof of correctness. |
| **Implementation** (code & config) | Current behavior and exact values (referenced by Context, not copied into it). | Authority to silently rewrite user or project requirements when code disagrees. |
| **Verification** (tests & runtime observations) | Only what was actually executed and observed on the current candidate. | Structural validation, installed instructions, static previews, historical CI, design adoption or subagent summaries. |
| **Task Material** (conversation, temporary exports, optional handoffs) | Ephemeral plans, investigation notes, intermediate evidence and unfinished status. | A second durable source of truth inside `project_context/**`. |

## 3. Minimal Default Footprint and Bounded Discovery

- **Small by default, layered by change rate**: plain `init` creates only `AGENTS.md`, `<harness-root>/config.yaml`, `project_context/global.md` and `project_context/context.toml`. Keep layers separated by abstraction and change frequency: L0 (`AGENTS.md` managed block) stays compact and universal; L1 (`context.toml` optional `summary` scope + `owns` path prefixes/globs, queried via `context list --index` or `context for <path>`) stays coarse-grained so routine edits do not churn the index; L2 (`project_context/**`) holds durable intent per single owner; L3 holds code and external controlling sources. Schema 5 defaults only to `global.md` plus explicit project selections (`default_files` without child traversal, default Areas, or `read_policy = "default"` nodes with transitive `default_children`). Architecture, Areas, verification docs and design resources are all opt-in.
- **Offline-first and tool-neutral**: `ty-context context list --default`, `--index`, and `context for <path>` assist discovery, but plain files remain directly readable without installing a CLI over the network or tying memory to one agent vendor. Multiple hosts share one `AGENTS.md` + `project_context/**` instead of keeping per-tool copies.
- **Dependency-driven widening, not blind scanning**: agents start from defaults, locate owners deterministically from affected code paths (`areas.root` / `owns`) or L1 summaries, and follow actual dependencies and controlling sources without waiting for trigger keywords. Reading adjacent areas or workspaces expands understanding, never authorization to edit them.
- **Scale-proportional retrieval (direct defaults vs. deterministic L1 vs. RAG)**: layering is not free—every extra serial tool call adds latency and re-sends conversation context. Match the mechanism to corpus size and recall tolerance:
  - *Small repos (a few docs within the 16 KB default soft budget)*: read defaults directly in one turn instead of splitting into `on-demand` layers.
  - *Medium-to-large repos (dozens of module-boundary docs across multi-turn sessions)*: deterministic L1 `owns` routing avoids carrying 20k–40k tokens of unrelated rules across 10–20 turns and prevents silent recall misses when a constraint's wording does not match the prompt (unlike probabilistic vector RAG, it also stays branch-synchronized in Git with zero index lag).
  - *Massive or open-ended corpora (hundreds/thousands of enterprise wikis, cross-repo postmortems, external docs, or large codebases)*: hand-maintained `owns` maps and full L1 indexes stop scaling; use code search/LSP or RAG (with hybrid retrieval/reranking) to trade deterministic recall for fast coarse filtering over unbounded text, keeping Tiny Context solely for the small set of must-not-miss repo invariants.
- **Single owner per durable fact**: keep sparse Areas/workspaces only where durable non-code facts exist; link to the owning document instead of repeating rules across files. Keep `doctor` soft budgets aligned with LLM context cost (6 KB per default file / 16 KB total default body advisory defaults).

## 4. Protected Implementation Freedom and Proportional Cost

- **Complexity scales depth, not ceremony**: the same short contract handles local fixes and complex cross-module work. Inside user scope and project constraints, the agent remains free to choose execution order, tools, decomposition, parallelism and local feedback cadence.
- **Proportional reuse and dependency discipline**: reuse suitable project/platform capabilities first; extract a shared unit when consumers must evolve together in one responsibility, not merely for superficial repetition; bound library/architecture investigations to material gaps and reuse confirmed decisions whose conditions still hold.
- **Cost admission bar for new rules**: any addition to default guidance or CLI machinery must solve a recurring real problem, stay near-zero cost for small tasks, scale with risk, avoid parallel authority or hidden state, and fit an existing owner.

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
- **Explicit semantic upgrades**: `sync` refreshes only supported managed startup text; schema-4 retirement requires explicit `upgrade` against the pinned `0.11.0` baseline, preserving exact normalized default body path sets and requiring pending old transactions to settle via the compatible old tool first.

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
