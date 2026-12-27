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

Do not log routine bug fixes, task progress, transient command outputs, one-off debugging notes, or implementation details already readable from code (call flows, symbol/flag lists, exact constants/tokens) in Context. For code-related topics, record only what reading the code cannot show—such as rejected alternatives (e.g., why a DB query skips a local TTL cache after a stale-read bug), hidden runtime/minifier/platform traps (e.g., unwrapped virtualization nodes or closure retention), soft-target vs. hard-cap intent, and reassessment/deletion conditions. Updating explicitly includes proactively deleting statements that are superseded, meet their deletion condition, describe removed features/traps, or are now enforced in executable code—do not wait until a file grows large, leave stale caveats behind, rewrite retired notes as history, or append dated changelogs (Git owns history). When an entire Context file has no remaining live durable facts, delete the file, remove its `context.toml` entry and incoming links, and sync `AGENTS.md` (use `role = "archive"` with no `owns` only if offline reference is intentionally needed). Before deleting, verify in code and current facts that the premise is truly gone—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain. Write clear, self-contained prose for a zero-context fresh session (explicit scope, conditions, exceptions, prevented cost, and reassessment/deletion condition), and never compress prose into cryptic shorthand, shorten/paraphrase live rules, or trim unrelated small files just to satisfy a soft byte budget—prefer staying above a soft target over losing live facts, and verify the destination owner preserves every constraint before removing a suspected duplicate. When an owner still grows large, prune verified-obsolete or code-readable restatements, move mechanical invariants into executable code (not code comments), then offload non-global rules from default files (never splitting `global.md` horizontally) or split on-demand files by narrower `owns` (or by independent sub-topic for `topic-only` docs, updating internal links and running `sync`).

## Why not move code-related Context into code comments?

Moving mechanical invariants into code means **executable** enforcement (shared constants, types, lint, build assertions, or tests)—never dumping durable Context prose into source code comments. Code comments are only seen *after* an agent opens that exact file and line, so hiding rejected designs, cross-module contracts, or platform traps in comments pollutes source files and breaks pre-edit discovery via `owns` routing (for example, an agent adding a new caller, wrapper, or cache elsewhere in the module would never see a comment buried in an adjacent helper). Keep durable non-code facts in their `owns`-anchored `project_context/**` owner, and leave source comments strictly for rare, single-spot implementation tricks if needed at all.

## Does it work offline without the CLI?

Yes. `ty-context context list --default` is optional. Without the CLI, read `project_context/global.md` and `project_context/context.toml` directly (`default_files`, default Areas, and `read_policy = "default"` nodes with their transitive `default_children`).

## Doesn't layered discovery add extra tool calls and cost more tokens?

In a small repository, yes—over-layering can cost more than it saves. If your repo only has 3–5 docs totaling a few thousand tokens (`< 16 KB`), keep them in the default set (`global.md` / `default_files`) and load them in one turn; `sync` emits no inline Context Map when there are no on-demand entries.

For medium repositories (~10–50+ module docs), Tiny Context eliminates the extra lookup hop by default (`inline_index: "auto"`): `ty-context sync` embeds a compact static Context Map (paths, single-level brace-folded `owns`, and 1-line summaries from `context.toml`, with no volatile byte counts) right inside `AGENTS.md` within two distinct safety caps—`12 KB` for the map itself (~3,000 tokens, the practical break-even envelope before flat directory overhead rivals a `context for` round-trip) and `20 KB` for total `AGENTS.md` (preserving a 4 KB buffer below Antigravity's 24 KB truncation cap). That trades a small cached startup cost (~500–2,500 tokens on non-coding chats) to save a full serial lookup round-trip on active coding sessions and sharply cut pull-based recall misses, while keeping 95%+ of module body text strictly on-demand. Rather than dropping the entire map at a binary cliff when a repository outgrows those caps, `sync` steps down deterministically across `full` → `core` (deferring low-frequency unowned `verification`/`deployment` runbooks behind one folder-grouped pointer line to `context.toml`) → `compact` (trimming verbose summary tails to 72 characters while preserving paths and `owns`) → `outline` (keeping a ~1 KB coarse directory signpost of top-level owned code prefixes with doc counts and cross-cutting topic paths so 3-layer lookup keeps turn-1 discoverability), and omits the inline block completely only if even `outline` exceeds the caps or when `inline_index: false` is set.

## When should I use `grep`, Tiny Context, or RAG?

They solve different problems and complement each other:

- **Use `grep` / code search / LSP** for symbols, exact values, call sites, and implementation details already in code. At small-to-medium scale, `grep` beats RAG (zero index lag, exact matches, whole-file context)—never duplicate code-recoverable facts into Markdown.
- **Use Tiny Context (`owns` + synced 2-layer Context Map)** for a repository's durable non-code invariants (typically a few to a few dozen docs): goals, non-goals, rejected alternatives, and *unknown-unknown* traps where an agent modifying `src/sky/render.ts` would never think to `grep` for `"OOM"`. Because routing binds to code paths (`owns`) rather than keywords, it catches constraints regardless of prompt wording and stays synchronized with Git branches with zero embedding infrastructure.
- **Use RAG** for massive unbounded corpora—hundreds or thousands of enterprise wikis, cross-repo incident archives, or external API docs—where flat ownership maps stop scaling. Keep Tiny Context strictly for the small set of must-not-miss repository invariants.

## Does it guarantee faster delivery?

No. Fewer files and shorter instructions do not automatically prove a measured speedup or model compliance. See [`benchmarking.md`](benchmarking.md) for the evidence boundary.

## Does it index the codebase or manage tasks?

No. Use code-search/LSP tools for symbols and external docs, and issue trackers or conversation/task-local notes for backlog and progress. Tiny Context only preserves durable repo-owned project facts.

## Why is the public README English-first?

The default README and npm package copy stay English-first for broad evaluation; Simplified Chinese documentation is maintained in [`README.zh-CN.md`](../README.zh-CN.md).
