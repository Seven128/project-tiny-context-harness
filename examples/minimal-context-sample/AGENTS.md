# Minimal Context Sample Agent Notes

Scope: this file demonstrates what a consumer repository might give to coding agents. It applies only inside this sample directory, not to the Project Tiny Context Harness source workspace.

## Fact Sources

- Project context: `project_context/global.md`
- Architecture context: `project_context/architecture.md`
- Context graph: `project_context/context.toml`
- Area context: `project_context/areas/main.md`
- Verification paths: `project_context/areas/main/verification.md`

## Work Rule

Read the relevant Context before changing sample code. If a change creates a durable product, architecture or validation fact, update `project_context/**`.

## Verification

- `npm test`
- `npm run validate-context`

<!-- ty-context:managed:begin -->
# Tiny Context development contract

Start with `project_context/global.md` and project-declared defaults (`default_files`, default areas, or the synced Context Map below). Locate relevant on-demand owners from the synced Context Map in this file when present, or via `project_context/context.toml` (`areas`, `owns`, `summary`/`read_when`) / `ty-context context for <path>` without waiting for trigger keywords; read oversized matched owners completely across chunks rather than skimming past constraints. Reuse unchanged reads; never install a CLI over the network just to read files. A failed query is incomplete, not empty; reading adjacent areas or workspaces never grants edit authority.

Apply first principles and objective calibration in reasoning and replies: lead with the ultimate goal and current context (scenario constraints and core invariants); keep steps, mechanisms, and jargon secondary, concise, and accurate rather than a play-by-play. Test premises before acting, keep conclusions bounded by observed evidence and failure modes, and never inflate partial passes, feasibility, or unverified assumptions into completion or viability.

Work within user and host authorization: handle routine reversible details directly, ask only for new authorization or genuine product/design tradeoffs (continuing independent work while waiting), preserve unrelated changes, and distinguish requirements from current implementation. Reading, discussion, and audit never authorize edits. Before changing shared code, public interfaces, schemas/config fields, CLI flags, or file paths, trace callers, consumers, and affected Context owners (`ty-context context for --git-diff` on multi-file edits) to bound blast radius—keep edits scoped and preserve existing compatibility unless breaking changes are explicitly authorized. Report actual outcomes, tradeoffs, unverified scope, and required human actions plainly—installed instructions, structural checks, previews, historical runs, tool success, and subagent summaries do not prove correctness or compliance.

Update the owning Context in place only when durable facts change—updating includes proactively deleting statements that are superseded, meet their deletion condition, describe removed features/traps, or are now enforced in executable code, rather than leaving stale caveats, rewriting retired notes as history, or appending dated changelogs (leave history to Git). When an entire Context file has no remaining live durable facts, delete the file, remove its `context.toml` entry and incoming links, and sync `AGENTS.md` (use `role = "archive"` with no `owns` only if offline reference is intentionally needed). Before deleting, verify in code and current facts that the premise is truly gone—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain. Write clear, self-contained prose for a zero-context fresh session with explicit scope, conditions, exceptions, prevented cost, and reassessment/deletion condition; never compress into cryptic shorthand/slash-jargon, shorten or paraphrase live rules, or trim unrelated small files just to clear a soft byte budget—prefer staying above a soft target over losing live facts, and verify the destination owner preserves every constraint before removing a suspected duplicate. When an owner still grows large, prune verified-obsolete or code-readable restatements and move mechanical invariants to executable code first; then offload non-global rules from default files (never splitting default files like `global.md` horizontally) or split on-demand files by narrower `owns` (or by independent sub-topic for `topic-only` docs, updating internal links and running `sync`). For code-related facts, record only what reading the code cannot show—such as rejected alternatives (e.g., skipping a cache after a stale-read bug), hidden runtime/build/platform traps (e.g., unwrapped layout nodes or closure leaks), soft-target vs. hard-cap intent, non-goals, entrypoints, controlling-source pointers, and non-obvious performance, memory, lifecycle, or payload/budget constraints—never narrating code flows, symbol/flag lists, or copying code/design values (reference them instead). Prefer enforcing mechanical invariants in code (executable shared constants, types, lint, or tests) rather than repeating them in prose—deleting any prose once code-enforced—and never turn or move durable Context into code comments; keep durable non-code facts in their `owns`-anchored module, runtime-host, or shared-contract owner (not pathless global grab-bags). Keep resources, plans, task progress, and evidence outside `project_context/**`. No role workflow, mandatory artifact, or machine Gate is required.
<!-- ty-context:managed:end -->

<!-- ty-context:index:begin -->
## Context Map (`project_context/context.toml`)

All paths are under `project_context/`. Read defaults first, then open only the on-demand owners matching your edited paths or topic (`ty-context context for --git-diff` checks batch changes).

- Defaults: `architecture.md`, `areas/main.md` (`.`), `global.md`
- `areas/main/verification.md` [verification] — when changing label suggestion behavior or checking the sample
<!-- ty-context:index:end -->
