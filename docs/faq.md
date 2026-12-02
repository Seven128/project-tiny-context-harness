# Frequently Asked Questions

For the full design rationale and retired-mechanism lessons, see [`DESIGN_PRINCIPLES.md`](DESIGN_PRINCIPLES.md) and [`PROJECT_SPEC.md`](../PROJECT_SPEC.md).

## Is this just `AGENTS.md`?

No. `AGENTS.md` holds the short startup contract and local hard boundaries; `project_context/**` holds durable project facts behind it (`global.md`, optional `architecture.md`, sparse `areas/**`, and `context.toml` routing metadata). Separating them keeps `AGENTS.md` compact (below host per-file caps such as Antigravity's 24,000-byte limit) while giving each durable fact a clear single owner.

## Why not just write a better README?

A README is for broad human onboarding. `project_context/**` is compact recovery memory for coding agents: what must not drift, which module owns what, confirmed decisions with reasons, and repeatable verification commands.

## How is this different from Obsidian (or an Obsidian MCP server)?

Obsidian is a **human-centered, cross-project knowledge vault**; Tiny Context is a **repo-bound Git contract for cold-start coding agents**. They solve opposite jobs and work best together:

- **Lifecycle**: an Obsidian vault lives in your personal folder across projects; `project_context/**` lives inside the code repository, switches with Git branches, and gets reviewed in Pull Requests alongside the code it governs.
- **Lookup style**: Obsidian encourages divergent linking and semantic search; Tiny Context aims for deterministic, narrow lookup (`ty-context context for <file>`) so an agent editing `src/payments/refund.ts` loads only that module's boundaries.
- **Size discipline**: personal vaults grow more valuable as you accumulate notes; agent startup memory gets noisier as it grows, so Tiny Context enforces soft budgets (`doctor`) and keeps drafts/progress out.

Put research, cross-project lessons, and long-form notes in Obsidian; distill the 5–10 durable boundaries a specific repo must enforce into `project_context/**`.

## How is this different from host-specific rules files?

Host rules (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules`, etc.) are tied to one tool. Tiny Context keeps durable project memory in plain repo files (`AGENTS.md` + `project_context/**`) readable by Antigravity, Codex, Claude Code, Cursor, Gemini CLI, OpenCode, Cline, Roo and humans alike. Support config can live under `.agents`, `.agent`, `.codex`, `.claude`, `.cursor`, `.gemini` or `.opencode` without splitting project memory.

## Why were the old stage workflows and Long-Task / DSA / DRA machinery removed?

Earlier versions (`<= 0.11.0`) externalized ordinary engineering into phase gates, exact Fact/Obligation ledgers, symbolic compilers and formal proofs. That added heavy authoring and maintenance overhead without being able to prove undeclared intent, real-world runtime truth or model compliance. Schema 5 retains the part with durable value—repo-native project memory, safe file maintenance and one short development contract—and leaves execution freedom and quality proof to the agent, project tests and human judgment.

## Does `validate-context` replace tests or prove Context is accurate?

No. `validate-context` checks structural recoverability only: manifest syntax, registered and direct-default paths, Unicode/case-fold identity collisions, path safety and explicitly declared `ty-context-controlling-source` local UTF-8 dependencies. It does not require fixed headings, forbid TODOs, verify prose truth or certify product correctness. Product quality belongs to project tests, CI, runtime observation and human review.

## When should Context be updated?

Update the owning file under `project_context/**` only when a **durable** fact changes:

- product goal, non-goal or confirmed decision (with rationale and reassessment conditions)
- module ownership, dependency, state or lifecycle boundary
- scoped adopted design-resource entry
- repeatable validation or operational entrypoint

Do not log routine bug fixes, task progress, transient command outputs or one-off debugging notes in Context.

## Does it work offline without the CLI?

Yes. `ty-context context list --default` is optional. Without the CLI, read `project_context/global.md` and `project_context/context.toml` directly (`default_files`, default Areas, and `read_policy = "default"` nodes with their transitive `default_children`).

## Doesn't layered discovery add extra tool calls and cost more tokens?

In a small repository, yes—over-layering can cost more than it saves. If your repo only has 3–5 docs totaling a few thousand tokens, keep them in the default set (`global.md` / `default_files`) and load them in one turn rather than splitting into `on-demand` layers.

Layering pays off once a repo grows to dozens of module-specific docs (say 20k–40k tokens total) across multi-turn sessions (10–20 turns): paying one lightweight lookup up front (often run in parallel with reading defaults) prevents carrying tens of thousands of unrelated tokens through every subsequent turn and reduces attention dilution or rework from applying the wrong module's rules.

## When should I use deterministic L1 routing vs. RAG?

They target different scales and complement each other:

- **Use Tiny Context L1 (`owns` + `summary`)** for a repository's core durable invariants (typically a few to a few dozen docs). Because routing binds directly to code paths, it never misses a hard constraint just because the user's prompt uses different wording, and it stays synchronized with Git branches with zero embedding infrastructure.
- **Use RAG (plus LSP / code search)** for massive enterprise wikis, cross-repo incident archives, external API docs, or fuzzy open-ended questions across hundreds or thousands of documents where manual `owns` maps and flat L1 indexes cannot scale. RAG trades deterministic recall for fast, bounded coarse retrieval over huge corpora (typically mitigated with hybrid BM25 + vector search, metadata filters, and reranking).

## Does it guarantee faster delivery?

No. Fewer files and shorter instructions do not automatically prove a measured speedup or model compliance. See [`benchmarking.md`](benchmarking.md) for the evidence boundary.

## Does it index the codebase or manage tasks?

No. Use code-search/LSP tools for symbols and external docs, and issue trackers or conversation/task-local notes for backlog and progress. Tiny Context only preserves durable repo-owned project facts.

## Why is the public README English-first?

The default README and npm package copy stay English-first for broad evaluation; Simplified Chinese documentation is maintained in [`README.zh-CN.md`](../README.zh-CN.md).
