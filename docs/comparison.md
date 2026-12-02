# Comparison Guide

Project Tiny Context Harness is intentionally narrow: it owns **durable repo memory and a short startup development contract**, not an agent runtime, task manager, spec workflow or semantic code index. See [`DESIGN_PRINCIPLES.md`](DESIGN_PRINCIPLES.md) for the underlying rationale.

## At A Glance

| Adjacent category | What it owns | How Tiny Context fits |
| --- | --- | --- |
| `AGENTS.md` alone | Startup instructions and hard boundaries. | Keeps `AGENTS.md` short and moves durable project facts into owned files under `project_context/**`. |
| Spec-first / workflow kits | Feature specs, phased plans and execution artifacts. | Complementary. Use heavier specs only when warranted; extract settled durable facts into `project_context/**`. |
| Task trackers / planners | Backlog decomposition, assignments and task state. | Complementary. Tiny Context stores durable project facts, never task progress. |
| Code search / LSP / RAG | Symbols, call sites, external docs and semantic retrieval over massive corpora. | Complementary. RAG shines when corpora grow to hundreds/thousands of enterprise wikis or open-ended queries where manual path mapping cannot scale (trading some recall certainty for bounded lookup, often tuned with hybrid search/reranking). Tiny Context owns the small set of repo invariants where missing a rule due to wording mismatch is unacceptable—using deterministic `owns` path routing with zero index drift across Git branches. |
| Personal PKM / Notes (Obsidian, Notion) | Human-centered, cross-project notes, research and divergent linking. | Complementary. Obsidian lives in your personal vault across projects; Tiny Context lives inside one Git repo, travels with branches and PRs, and stays deliberately tiny for cold-start agent routing. |
| Vendor/IDE agent memory | Tool-specific session continuity. | Portable repo-native baseline shared by Antigravity, Codex, Claude Code, Cursor, Gemini CLI, OpenCode and humans. |
| README / API docs | Human onboarding, reference docs and release notes. | Complementary. Context is the smaller recovery surface an agent reads before editing. |

## Four-Dimension Trade-Off Matrix

Tiny Context is shaped around four linked choices: **narrow non-code project scope** (making module ownership cheap to enumerate), **progressive deterministic L0–L3 read/write**, **soft footprint budgets** on startup/default memory, and **lightweight tool neutrality**. Comparing adjacent options along those exact dimensions:

| Solution | Scope & Enumerability | Lookup & Update Model | Footprint Discipline | Weight & Tool Lock-In |
| --- | --- | --- | --- | --- |
| **Tiny Context** | Narrow: settled non-code facts for one repo; small enough to enumerate module `owns` cheaply | Deterministic L0–L3 path routing (`context for` / `--git-diff`) + single-owner updates | Explicit soft budgets (`AGENTS.md` ~500t / 24 KB alert; default body 6 KB/file, 16 KB total) | Lightweight plain Git files + optional CLI; tool-neutral across agents, CI, and editors |
| **Obsidian / Personal PKM (with or without MCP)** | Broad: personal cross-project vault, research, drafts, and notes mixed together | Divergent wikilinks & search; great human GUI (can even edit `project_context/` locally), weak deterministic module routing | Opposite gravity: encourages accumulation rather than staying thin | Ties native features (`[[wikilinks]]`, plugins, Dataview) to Obsidian; extra setup for teammates/CI |
| **Single `AGENTS.md` / ad-hoc `docs/`** | Unstructured mix of global rules and module details | All-at-once load (`AGENTS.md`) or manual grep across `docs/`; unclear write owner | No built-in layering or default-body budget checks | Zero dependencies, but bloats or drifts quickly as repo grows |
| **Heavy Spec / Workflow Kits** (Spec Kit, BMAD, etc.) | Full R&D lifecycle including per-feature PRDs, plans, and task progress | Template-driven multi-file generation; heavy read/write ceremony for routine edits | Accumulates per-task work products; no startup footprint ceiling | Heavy repository scaffolding and workflow lock-in |
| **Vendor Rules** (`.cursor/rules`, `.claude/rules`) **& RAG / MCP Memory** | Vendor rules focus on coding conventions; RAG covers unbounded/massive corpora | Vendor rules auto-inject per glob; RAG uses probabilistic Top-K search (fast on thousands of docs, may miss differently-worded invariants) | Vendor rules lack cross-tool budget checks; RAG controls retrieved window via Top-K but can surface stale noise | Vendor rules lock to one host; RAG/MCP requires indexing/runtime infrastructure |

## Choosing By Context Scale

| Context size & query nature | Best fit | Why |
| --- | --- | --- |
| Small repo (a few docs, well under 16 KB) | Read defaults directly (`global.md` + `default_files`) | Avoids paying extra tool-call round-trips for negligible token savings. |
| Growing / multi-module repo (dozens of boundary docs, multi-turn sessions) | Tiny Context L1 (`context.toml` + `owns`) | Deterministic recall with zero index lag across Git branches; avoids dragging tens of thousands of unrelated tokens across 10–20 turns. |
| Massive enterprise wikis / cross-repo docs / fuzzy open-ended search | RAG (hybrid search + reranking) & LSP/code search | Manual `owns` maps and flat L1 indexes do not scale to thousands of unstructured docs; probabilistic coarse retrieval is required there. |

## Use Tiny Context When

- Fresh sessions keep rediscovering the same project goals, non-goals, ownership boundaries or validation commands.
- Multiple people or coding-agent hosts touch the same repository and need one shared memory contract.
- A single `AGENTS.md` has started to bloat or duplicate project rules across tool-specific files.

## Use Something Else When

- You want an autonomous agent runtime, backlog manager, semantic code index or compliance-grade approval workflow.
- You need proof that code works—use project tests, CI, runtime observation and human review.

## Admission Test for Context Facts

Before writing a fact into `project_context/**`, ask:

> Would a fresh coding agent need this durable fact to make a safe change, and is it hard to recover accurately from code alone?

If yes, record it at its single owning file. If no, keep it in code, tests, README, issue trackers or task-local notes.
