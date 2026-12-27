# Tiny Context product design

Tiny Context is a lightweight, repo-bound project-memory harness plus a short automatically applicable development contract. Its goal is to let any coding agent **efficiently and automatically sense when to read and when to write** durable non-code project context across the full R&D lifecycle—without bolting on an external personal knowledge base or prescribing a heavy engineering workflow.

For the underlying design philosophy, trade-offs, retired-mechanism lessons and spec restraint rules, see [`docs/DESIGN_PRINCIPLES.md`](docs/DESIGN_PRINCIPLES.md).

## Positioning and sweet spot

- **Repo-bound assistant memory, not a personal PKM**: tools like Obsidian excel as personal, cross-project, divergent vaults built around pull-based search, backlinks, and unbounded accumulation. Project context is bound to one Git repository (branching and reviewing with code) and must surface deterministically by affected code path so cold-start agents do not miss *unknown-unknown* pitfalls.
- **Explicit project-size sweet spot**: because the outer startup contract and inline Context Map travel with every session inside bounded caps (`12 KB` map / `20 KB` total `AGENTS.md`), Tiny Context targets a clear middle range:
  - *Too small (1–5 short docs within `16 KB`)*: keep everything flat in defaults (`global.md` / `default_files`); `sync` emits no inline map.
  - *Sweet spot (~10–50+ active module docs)*: deterministic 1-hop path routing (`owns`) with bounded always-on prefix cost, zero vector DB, and zero index lag across Git branches.
  - *Too large (hundreds/thousands of enterprise wikis or open-ended fuzzy search)*: delegate bulk text management to dedicated search/RAG systems, keeping Tiny Context strictly for the repository's must-not-miss invariants.

## Durable memory and write-quality constraints

Auto-sensing when to write collapses if agents turn memory into bloated logs, code restatements, or cryptic shorthand. Every write to `project_context/**` follows four non-negotiable rules:

- **Record only durable facts reading code cannot show**: project goals, non-goals, ownership boundaries, rejected alternatives and why they failed, hidden runtime/build/platform traps, soft-target vs. hard-cap intent, lifecycle and budget constraints, confirmed user decisions, operational entrypoints, and controlling-source pointers. Never narrate code flows, list symbols/flags, or copy exact code/design constants (reference their source instead).
- **Enforce mechanics in executable code—never migrate Context into code comments**: put mechanical invariants into shared constants, types, linters, build assertions, or tests. Never move or duplicate durable Context prose into source comments: comments pollute code and break pre-edit `owns`-routed discovery when a caller is added elsewhere.
- **Zero-context readable prose, updated and pruned in place**: write clear, self-contained prose stating scope, conditions/exceptions, prevented cost, and reassessment or deletion conditions. Never compress into cryptic shorthand/slash-jargon, shorten or paraphrase live rules, or trim unrelated small files just to clear a soft byte budget—prefer staying above a soft target over losing live facts, and verify the destination owner preserves every constraint before removing a suspected duplicate. Updating includes proactively deleting statements that are superseded, meet their deletion condition, describe removed features/traps, or are now enforced in executable code—never leaving stale caveats, rewriting retired notes as history, or appending dated changelogs (Git owns history). When an entire Context file has no remaining live durable facts, delete the file, remove its `context.toml` entry and incoming links, and sync `AGENTS.md` (reserve `role = "archive"` with no `owns` only for intentional offline reference). Before deleting, verify in code and current facts that the premise is truly gone—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain. When an owner still grows large, prune verified-obsolete or code-readable restatements first, move mechanical invariants to executable code, then offload non-global rules from default files (never splitting default files like `global.md` horizontally) or split on-demand files by narrower `owns` (or by independent sub-topic for `topic-only` docs, updating internal links and running `sync`).
- **Clean boundaries**: colocate irreducible module constraints with their `owns`-anchored module, runtime-host, or shared-contract owner (not pathless global grab-bags); keep `role = "archive"` isolated from active routing and health totals; keep design source files, task plans, progress, and evidence outside `project_context/**`. No task ledger, fixed headings, or truth claims from structural validation.

## Bounded progressive discovery (5-stage 2-layer → 3-layer)

Progressive loading trades off **always-on token cost when context is unused** against **lookup round-trips and outer-layer awareness when context is needed**: deeper layering saves unused-session tokens, but thins outer-layer cues so agents lose track of when to read or update context; a thicker outer layer boosts awareness at the cost of carrying more tokens every turn.

Tiny Context balances this with an auto-bounded static Context Map in `AGENTS.md` (`inline_index: "auto"`, default) derived from `project_context/context.toml` (`default_files`, `areas`, `owns` path globs, optional `routing = "topic-only"`, and 1-line summaries—never volatile byte/token counts). As active on-demand entries grow toward the `12 KB` map or `20 KB` `AGENTS.md` safety caps, `sync` degrades deterministically across **five stages** ordered by daily coding relevance:

1. **`full` (2-layer)**: all active on-demand owners inline with single-level brace-folded `owns` for 1-hop read/write discovery.
2. **`core` (2-layer)**: defers low-frequency, unowned `verification`/`deployment` runbooks behind one folder-grouped pointer line to `context.toml`, keeping every `owns`-anchored, `area`, and `topic-only` owner 1-hop.
3. **`compact` (2-layer)**: truncates verbose inline summaries to 72 characters while keeping every path and `owns` pattern intact.
4. **`outline` (guided 3-layer)**: replaces the file-level list with a compact coarse signpost of defaults, areas, top-level owned code prefixes with doc counts, cross-cutting topic paths, and deferred operational folders so 3-layer lookup keeps turn-1 discoverability.
5. **Pure 3-layer fallback (omitted)**: omits the inline block only if even `outline` exceeds the caps (or when `inline_index: false`), relying on `context.toml` and `ty-context context for <path>`.

Default reading always starts with `global.md` and explicit project selections. Direct offline file reading works without CLI or network installation. Areas remain optional and sparse; reading relevant dependencies expands understanding, never authorization to edit.

## Development contract

The always-on startup block in `AGENTS.md` stays ultra-compact (~4.6 KB / ~1,190 tokens) and owns four universal invariants: progressive Context discovery (read completely across chunks when matched), first-principles & evidence-calibrated reasoning, explicit authorization, blast-radius/compatibility checking before shared changes, and honest reporting boundaries, and single-owner in-place durable memory maintenance (enforcing the write-quality constraints above). No mandatory plans, design handoffs, model checkpoints, delegation, bundled workflow skills, or machine Gates are imposed.

Reusable cross-project R&D workflow skills live outside this package (for example in the standalone `project-workflow-skills` global plugin). `ty-context skill` is retired in `0.14.0` with explicit migration diagnostics; `init`, `sync`, and `upgrade` never install or delete project-owned skill directories.

## Maintenance, diagnostics and migration

- **Minimal setup & sync**: `init` creates only the minimal startup and Context files. `sync` refreshes the managed contract and auto-bounded static Context Map without semantic migration.
- **Explicit schema-5 upgrade**: retiring schema 4 requires explicit `upgrade` against the pinned `0.11.0` baseline while protecting user modifications, histories, worktrees, exact normalized default body path sets, and live dependencies. Pending schema-4 Context transactions must settle through the compatible old tool first.
- **Structural checks vs. advisory health**: `validate-context` checks supported structural, configuration, path-safety, and explicit `ty-context-controlling-source` rules only (never headings, prose truth, or ordinary links). In `doctor` (`--json` / `--strict`), `context inspect`, and `context for`, soft footprint budgets (`16 KB` total default, `24 KB` active on-demand file, `32 KB` multi-owner match set with per-file and shared-ancestor attribution) emit nonblocking **`advisories`** that never fail `--strict` so agents are never pressured into lossy byte-shaving; `doctor` **`warnings`** (failing only under `--strict`) are reserved for real hazards—`>= 45 KB` single-read window truncation, `> 24 KB` heavy total default startup footprint, `owns` blind spots or stale/catch-all patterns, `archive` residual `owns`, intra-`project_context/**` broken links/`#anchor`s, `AGENTS.md > 24 KB` truncation, inline-map sync drift, and `< 1 KB` cap headroom—without changing `validate-context` pass/fail rules.
- **Recoverable file safety**: `register` and `move` keep dry-run defaults, mutual-exclusion locks, byte/identity CAS comparisons, lossless manifest patching, and recoverable journals; this is file safety rather than task orchestration or multi-file filesystem atomicity.

## Historical boundary and verification

Earlier releases (`<= 0.11.0`) offered Long-Task, DSA/DRA, exact facts, formal handoffs, machine completion, and proof/cost governance; the project owner explicitly retired those product promises. Historical artifacts remain ordinary readable files, and compatibility stays bounded to retirement diagnostics and migration—never a hidden old runtime.

Verify changes with ordinary logic, maintenance, key integration/migration, and actual tarball consumer tests. Report actual execution and unverified scope plainly; make no claim of zero model omission, universal quality, or measured speedup without evidence. Stop expanding machinery once approved behavior is implemented and verified.
