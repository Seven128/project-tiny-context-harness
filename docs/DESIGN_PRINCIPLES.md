# Tiny Context Design Principles

This document explains **why** Tiny Context is shaped the way it is: its core thesis, underlying engineering principles, hard boundaries and the lessons distilled from retired heavy mechanisms. For the concise product specification, see [`PROJECT_SPEC.md`](../PROJECT_SPEC.md).

## 1. Core Thesis: Repo-Bound Auto-Aware Project Memory, Not PKM or Process Choreography

Modern coding agents are capable inside one focused thread; the recurring failure happens when a **fresh session** starts without the project-specific context that lives outside the code—product goals, non-goals, confirmed design and architecture trade-offs, operational entrypoints, and development pitfalls that reading source alone cannot reveal.

Why build a dedicated repo-bound harness instead of reusing a personal knowledge tool like **Obsidian** (even with plugins or MCP) or stuffing everything into one `AGENTS.md`?

- **Why not Obsidian / personal PKM**: Obsidian is designed as a *personal, cross-project, divergent knowledge vault*. Its defining strength—backlinks and freeform graph accumulation—naturally encourages collecting unbounded notes without scope or budget constraints, and retrieval remains predominantly pull-based (searching keywords, tags, or links once you already know what to look for). It is also an extra tool outside the repository. By contrast, project context is inherently bound to one Git repository (branching, reviewing, and evolving with code), and what a developer needs is a **lightweight project-assistant harness** that **automatically senses when to read and when to write** the right module context—even when a task prompt never mentions the pitfall keyword (*unknown-unknowns*). Retrofitting a personal PKM into a repo-bound, path-routed, size-disciplined harness costs more than building a minimal native layout.
- **Why not a single flat `AGENTS.md` or heavy workflow machinery**: stuffing all project rules into one `AGENTS.md` bloats every session and risks hitting host single-file truncation caps (such as Antigravity's 24,000-byte limit). Conversely, turning ordinary engineering into a machine-enforced workflow adds ceremony faster than it prevents defects.

Tiny Context therefore stays narrow, owning only two responsibilities:

1. **Durable project memory (`project_context/**`)**: plain-text, repo-native, offline-readable facts held by clear single owners and routed by an optional sparse manifest (`project_context/context.toml`).
2. **One short development contract (`AGENTS.md` managed block)**: an automatically applicable set of engineering obligations that requires no role workflow, task state machine or completion Gate.

Those two surfaces close one causal loop across four mechanisms:

- **Write-quality scope discipline**: enforce mechanical invariants in executable code and keep only code-invisible durable facts in `project_context/**` (never narrating code flows and never migrating Context into code comments). Because scope stays narrow and prose stays revised in place, the corpus stays small enough to map module ownership cheaply without choking the read-side index.
- **Bounded 5-stage 2-layer → 3-layer progressive reading**: keep 95%+ of module body text strictly on-demand while embedding a bounded static routing directory (`context.toml` → `AGENTS.md`) so agents know *before their first tool call* what to read and where to write back, degrading gracefully by importance/frequency before falling back to pure 3-layer lookup.
- **Explicit footprint and routing discipline**: nonblocking `doctor`, `context inspect`, and `context for` advisories curb silent bloat, flag `owns` blind spots, broken intra-Context links, and inline-map drift, and warn on host startup overrides—without turning prose health into rigid workflow gates.
- **Lightweight & tool-neutral**: plain Git files with an optional CLI—zero vector DB, zero daemon, no lock-in to a specific editor (you can still open `project_context/**` in Obsidian or any IDE to edit Markdown) or coding-agent host.

## 2. Epistemic Separation

A reliable repository memory depends on keeping four kinds of information distinct:

| Surface | What it owns | What it must never impersonate |
| --- | --- | --- |
| **Durable Context** (`project_context/**`) | Only what reading code cannot show: goals, non-goals, rejected alternatives, hidden runtime/build/platform traps, soft-target vs. hard-cap intent, ownership/lifecycle/budget boundaries, confirmed decisions with prevented cost and reassessment/deletion conditions, repeatable entrypoints. | Code restatements (call flows, symbol/flag inventories, copied constants/tokens), mechanical invariants enforceable via executable code, task progress, run logs, or proof of correctness. |
| **Implementation** (executable code, types, checks) | Current behavior, exact values, and mechanical invariants (shared constants, types, lint, build/payload assertions)—discovered via `grep`/code-search rather than copied into Context. | Authority to silently rewrite user or project requirements when code disagrees—or a dumping ground of code comments substituting for durable Context. |
| **Verification** (tests & runtime observations) | Only what was actually executed and observed on the current candidate. | Structural validation, installed instructions, static previews, historical CI, design adoption or subagent summaries. |
| **Task Material** (conversation, temporary exports, optional handoffs) | Ephemeral plans, investigation notes, intermediate evidence and unfinished status. | A second durable source of truth inside `project_context/**`. |

## 3. Minimal Default Footprint, Layer-vs-Awareness Trade-off, and Write-Quality Loop

- **Small by default, layered by change rate**: plain `init` creates only `AGENTS.md`, `<harness-root>/config.yaml`, `project_context/global.md` and `project_context/context.toml`. Keep surfaces separated by change rate: `AGENTS.md` holds the compact contract (~3.2 KB) plus—when active on-demand nodes exist and fit safety caps—the auto-synced static Context Map; `project_context/context.toml` is the canonical routing source (`summary`, `owns` globs, optional `routing = "topic-only"`); `project_context/**/*.md` holds durable intent per single owner; code and controlling sources hold implementation details. Schema 5 defaults only to `global.md` plus explicit project selections (`default_files` nonrecursively, default Areas, or `read_policy = "default"` nodes with transitive `default_children`).
- **The Layering vs. Awareness dilemma and 5-stage degradation**: progressive loading makes a fundamental trade-off between **unused-session token cost** and **lookup round-trips + outer-layer awareness**:
  - *More layers (thinner outer layer)* save tokens when a session does not touch project context, **but** pay extra tool-call round-trips (re-sending conversation prefix + latency) when context *is* needed, and—more critically—**leave fewer routing cues in the always-on outer layer, so the agent is less aware of when it should read or write context**.
  - *Fewer layers (thicker outer layer)* boost turn-1 recall and cut lookup hops, **but** increase the fixed always-on token tax on every session and risk hitting host single-file truncation caps (such as Antigravity's `24 KB` limit).
  - Tiny Context resolves this compromise with an auto-bounded static Context Map (`inline_index: "auto"`, no volatile byte/token counts) capped at **`12 KB` (~3,000 tokens, the break-even envelope before flat directory overhead rivals a `context for` hop and dilutes attention)** and **`20 KB` total `AGENTS.md` (a 4 KB buffer below 24 KB truncation)**. Instead of dropping the whole map at a cliff, `sync` degrades deterministically across **five stages** ordered by daily coding importance and hit frequency (reporting the active tier in `doctor`, `sync`, and stepped-down headings):
    1. **`full` (2-layer)**: all active on-demand entries inline with single-level brace-folded `owns`, giving 1-hop read/write awareness.
    2. **`core` (2-layer)**: defers unowned operational (`verification`/`deployment`) runbooks behind one folder-grouped pointer line to `context.toml`. *Accepted trade-off*: operational runbooks are less likely to be passively noticed during routine feature coding, which is acceptable because they are consulted intentionally during releases/deployments, whereas dropping `owns`-anchored code owners to 3-layer would raise recall misses on every routine edit.
    3. **`compact` (2-layer)**: trims verbose inline summaries to 72 characters while keeping every path and `owns` pattern intact (`context.toml` itself stays untouched), preserving exact code-path matching.
    4. **`outline` (guided 3-layer, ~0.8–1.5 KB)**: replaces file-level entries with a coarse directory signpost (defaults, areas, top-level owned code prefixes with doc counts, cross-cutting topic paths, and deferred operational folders) scaling with workspace roots rather than file count, preserving turn-1 discoverability before 3-layer `context for <path>` / `context.toml` lookup.
    5. **Pure 3-layer fallback (omitted)**: omits the inline block only when even `outline` exceeds `12 KB` / `20 KB` (or `inline_index: false`). Reassess these caps if target hosts substantially raise per-file caps or adopt native deterministic path-scoped injection.
- **Scale-proportional sweet spot (flat defaults vs. 2-layer vs. 3-layer vs. `grep` vs. RAG)**: because the outer contract and inline directory are always-on prompt text with a hard ceiling, Tiny Context has a deliberate sweet spot rather than trying to replace every memory system:
  - *Small repos (1–5 docs within the `16 KB` default soft budget)*: read flat defaults directly in one turn; `sync` emits no inline map when there are no on-demand entries.
  - *Sweet spot — medium-to-growing repos (~10–50+ active module docs)*: bounded 2-layer Context Map (`full` → `core` → `compact`) gives deterministic 1-hop recall and write-target discovery across Git branches without dragging 20k–100k tokens of unrelated module bodies into every turn.
  - *Large multi-domain repos*: `outline` keeps guided 3-layer discoverability at ~1 KB before pure 3-layer omission.
  - *Code lookup (`grep`/LSP) & massive corpora (RAG)*: `grep`/LSP owns code-recoverable symbols and flows with zero index lag; Tiny Context owns the small set of must-not-miss non-code invariants and *unknown-unknown* traps where prompts never mention the pitfall keyword (`owns` path routing beats keyword triggers); RAG / dedicated knowledge systems own massive unbounded corpora (hundreds/thousands of enterprise wikis or cross-repo archives), complementing Tiny Context rather than competing with it.
- **Offline-first, tool-neutral, read ≠ edit**: plain files remain directly readable without installing a CLI over the network or locking into one agent vendor. Agents expand reads along real dependencies without waiting for trigger keywords; reading adjacent areas or workspaces never grants edit authority.
- **Write-quality loop (single owner, code-invisible filter, zero-context prose, anti-comment boundary)**: automatic write awareness breaks down if unconstrained writes inflate files past soft budgets (forcing premature index degradation) or degrade clarity. Four linked rules protect the loop:
  1. **Single owner, updated in place**: colocate irreducible module constraints with their `owns`-anchored module, runtime-host, or shared-contract owner (`routing = "topic-only"` only for genuine repo-wide references; `role = "archive"` isolated from active routing and totals). Replace or delete superseded facts in place instead of appending dated logs (Git owns history).
  2. **Clear zero-context prose (anti-Goodhart)**: write self-contained sentences stating **scope → conditions/exceptions → prevented cost → reassessment/deletion condition** so future sessions understand *why* a rule exists and when it can be deleted. Never compress into cryptic telegraph shorthand to game a byte budget; when an owner grows large, prune stale history and code-readable restatements → move mechanical invariants into executable code → split by `owns` (using `doctor` link/anchor checks to keep cross-links intact).
  3. **Code-invisible filter & anti-comment boundary**: enforce mechanical invariants via *executable* code (shared constants, types, lint, build assertions, tests), and **never turn or move durable Context into code comments**. Migrating rejected designs, cross-module contracts, or platform traps into comments pollutes source and breaks pre-edit `owns` discovery (an agent only sees a line comment after opening that exact line, never before adding a new caller or wrapper elsewhere in the module).
  4. **Physical reading-window budgets**: `doctor` watches advisory soft budgets aligned with real reading windows and LLM cost (`6 KB` / `16 KB` defaults; `24 KB` active on-demand file / `32 KB` multi-owner match set with per-file and shared-ancestor attribution / `45 KB` single-read truncation warning; `< 1 KB` headroom warning on the `12 KB` / `20 KB` inline map caps).

  | Category | Write in `project_context/**` (code cannot show) | Leave in executable code (do not narrate in Context) | Do NOT dump into code comments |
  | --- | --- | --- | --- |
  | **Rejected alternatives** | Why a DB query intentionally skips a local TTL cache (a prior cache let in-flight reads resurrect deleted records), or why pull-down-to-dismiss was rejected due to scroll-bounce conflict—plus when to reconsider. | The current DB query call chain, SQL columns, or current gesture handler parameters. | Multi-paragraph "do not add a cache here because..." essays pasted over callers—easy to miss when a new caller is added elsewhere. |
  | **Hidden runtime / build / platform traps** | Why a virtualized scroll container's children must stay unwrapped (a wrapper silently drops off-screen items), why callback factories stay module-frozen to stop minifier inlining from retaining page/Canvas closures in RAM, or a dev-tool overlay bug that requires real-device checks. | The helper names, internal boolean state flags (`isActive`/`isPaused`), shader grid dimensions, or exact wrapper markup already visible in the file. | Cross-file lifecycle or minifier-retention contracts hidden inside one helper's inline comments instead of the module's `owns`-routed Context. |
  | **Limit intent & product red lines** | Whether a 16 MiB GPU texture budget constant is a *soft pressure target* rather than a hard cap (strict eviction causes wide-field frame thrashing), or why stale data degrades silently without a delay banner while future frames remain. | Exact numeric constants (`16 * 1024 * 1024`), animation durations/bezier values, token hex codes, or enum definitions already declared in source/config. | Product/UX red lines or cross-layer budget tradeoffs scattered across source comments instead of the owning contract doc. |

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
