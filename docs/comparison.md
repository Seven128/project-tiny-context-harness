# Comparison Guide

Project Tiny Context Harness is intentionally narrow: it owns **durable repo memory and a short startup development contract**, not an agent runtime, task manager, spec workflow or semantic code index. See [`DESIGN_PRINCIPLES.md`](DESIGN_PRINCIPLES.md) for the underlying rationale.

## At A Glance

| Adjacent category / notable projects | What it owns | How Tiny Context fits |
| --- | --- | --- |
| **Single flat `AGENTS.md` / ad-hoc `docs/`** | Zero-setup startup rules or unstructured repo docs. | Better for tiny repos (≤ 4–5 docs). Beyond ~10–20 docs, Tiny Context prevents `AGENTS.md` truncation (> 24 KB) and replaces blind `docs/` scanning with `owns` routing. |
| **Memory Bank** (Cline / Roo community pattern) | Fixed 6-file Markdown folder (`projectbrief.md`, `activeContext.md`, `progress.md`, etc.). | Pure Markdown like Tiny Context, but mixes volatile task progress into project memory and lacks `owns` path routing, 5-stage cap degradation, or write-quality/budget checks. |
| **Rule syncers** (`rulesync`, `agentsync`) | Compiling one rule source into `CLAUDE.md`, `.cursor/rules`, `AGENTS.md`, etc. | Complementary: solves vendor file format translation; Tiny Context owns modular `project_context/**`, deterministic `owns` discovery, 5-stage cap protection, and write-quality health. |
| **Background hook / DB memory** (`claude-mem`, `beads`) | Automated SQLite/Chroma session capture (`claude-mem`) or Dolt task-dependency graphs (`beads`). | Heavier runtime/DB/LLM infrastructure focused on session transcripts or task graphs; Tiny Context stays zero-DB, plain Git Markdown reviewed in PRs for settled non-code invariants. |
| **Spec-first / workflow kits** (`spec-kit`, `OpenSpec`, `BMAD`) | Full Constitution → Spec → Proposal → Plan → Tasks R&D workflows. | Heavy process choreography accumulating per-feature artifacts; use only when warranted, and distill settled durable facts into `project_context/**`. |
| **Personal PKM / Graph MCP** (`Obsidian`, `basic-memory`) | Human-centered, cross-project vaults, `[[wikilinks]]`, research, and divergent linking. | Complementary: personal vaults grow by accumulation across projects; Tiny Context stays strictly repo-bound, narrow, and path-routed for cold-start coding agents. |
| **Code structure, external docs & RAG** (`Serena`, `Context7`, LSP, RAG) | LSP symbol maps (`.serena`), up-to-date external library docs (`Context7`), and semantic retrieval over huge corpora. | Complementary: code search/LSP owns code-recoverable symbols and RAG owns hundreds/thousands of wikis; Tiny Context owns the small set of must-not-miss repo invariants. |

## Four-Dimension Trade-Off Matrix

Tiny Context is shaped around four linked choices: **narrow code-invisible scope + write-quality rules**, **bounded 5-stage 2-layer → 3-layer deterministic routing**, **soft footprint budgets**, and **lightweight tool neutrality**. Comparing concrete counterparts along those exact dimensions:

| Solution | Scope & Enumerability | Lookup & Update Model | Footprint & Write Discipline | Weight & Tool Lock-In |
| --- | --- | --- | --- | --- |
| **Tiny Context** | Narrow: settled code-invisible facts for one repo; small enough to enumerate module `owns` cheaply | Auto-bounded 2-layer Context Map (`full → core → compact → outline` → 3-layer) + single-owner in-place updates | Layered footprint health (`12 KB / 20 KB` map caps; nonblocking `16 KB` default total / `24 KB` file / `32 KB` match-set advisories; `24 KB` default total & `45 KB` read-window warnings) + lossless code-invisible contract | Lightweight plain Git files + optional CLI; tool-neutral across agents, CI, and editors |
| **Single flat `AGENTS.md` / `docs/`** | Unstructured mix of global rules and module details | All-at-once load (`AGENTS.md`, truncates past 24 KB) or ad-hoc directory scan across `docs/` | No layering, cap degradation, or budget/link checks | Zero setup (best for ≤ 4–5 short docs), degrades past ~20 KB |
| **Memory Bank (Cline / Roo)** | Mixes durable project context with volatile `activeContext.md` / `progress.md` | Loads fixed core files up front; no deterministic code-path (`owns`) routing | No size cap protection or anti-comment/shorthand guardrails | Plain Markdown, but convention tied to Cline/Roo style loops |
| **Rule Syncers (`rulesync`, `agentsync`)** | Instruction/rule syntax across hosts | Compiles/copies rules into vendor filenames (`CLAUDE.md`, `.cursor/rules`, etc.) | Does not manage modular on-demand memory, `owns` globs, or 5-stage cap degradation | Lightweight CLI; complementary to Tiny Context |
| **Hook / DB Memory (`claude-mem`, `beads`)** | Captures session observations/logs (`claude-mem`) or long-horizon task graphs (`beads`) | Background hooks + SQLite/Chroma semantic search or Dolt CLI queries | Grows via automated capture; opaque compared to PR-reviewed Markdown | Requires DB/daemon/hooks (and LLM worker or specific host) |
| **Spec / Workflow Kits (`spec-kit`, `OpenSpec`, `BMAD`)** | Full R&D lifecycle including per-feature PRDs, proposals, plans, and task lists | Template-driven multi-file ceremony for every feature | Accumulates per-task artifacts; no startup footprint ceiling | Heavy repository scaffolding and workflow ceremony |
| **Personal PKM / Graph MCP (`Obsidian`, `basic-memory`)** | Broad personal cross-project vault, research, drafts, and wikilinks | Pull-based search, backlinks, and MCP semantic lookup; weak code-path `owns` routing | Opposite gravity: encourages unbounded accumulation | External vault/MCP setup; `project_context/` can still be edited in Obsidian |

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
