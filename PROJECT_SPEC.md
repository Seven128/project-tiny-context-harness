# Tiny Context product design

Tiny Context preserves project-specific information and supplies a short automatically applicable development contract. It helps an agent recover intent and maintain files; it does not prescribe an entire engineering workflow.

For the underlying design philosophy, trade-offs, retired-mechanism lessons and spec restraint rules, see [`docs/DESIGN_PRINCIPLES.md`](docs/DESIGN_PRINCIPLES.md).

## Durable memory

Keep difficult-to-recover goals, non-goals, responsibilities, dependency and lifecycle boundaries, user decisions, rationale, operational entrypoints and references. Prefer enforcing mechanical invariants in code (shared constants, types, lint, or tests) rather than duplicating them in prose; keep Context decoupled from code comments and colocate irreducible performance, memory, lifecycle, and payload/budget constraints with their `owns`-anchored module, runtime-host, or shared-contract owner (not pathless global grab-bags), stating scope, prevented cost, and reassessment or deletion conditions. Revise and prune Context in place rather than appending dated changelogs so obsolete constraints are deleted cleanly when requirements or limits change. Code owns exact implementation. Existing design sources remain useful without a formal adoption state machine. No task ledger, fixed headings or claims of fact correctness from structural validation.

Default reading starts with `global.md` and project-declared selections. Catalog owns selection, progressive L1 indexing (`summary` and `owns` path patterns via `context list --index` and `context for`), and diagnostics; direct file reading works without CLI/network installation. By default (`inline_index: "auto"`), `sync` embeds a static Context Map (paths, `owns`/`area`, and summaries—never volatile byte/token counts) in `AGENTS.md` whenever on-demand entries exist and stay within safety caps (`<= 12 KB` map / `<= 20 KB` total `AGENTS.md`), giving 2-layer 1-hop lookup and automatically falling back to 3-layer `context.toml` / `context for` lookup past those caps (or when `inline_index: false`). Areas and workspace organization remain optional and sparse. Relevant dependencies expand reading, never authorization to edit.

## Development contract

The always-on startup block in `AGENTS.md` stays ultra-compact (~2.5 KB / ~640 tokens): progressive Context discovery (via the synced Context Map or `context.toml` / `context for`), first-principles & evidence-calibrated judgment, authorization/honesty boundaries, and single-owner in-place durable memory maintenance (enforcing mechanical invariants in code first, keeping irreducible `owns`-anchored constraints with explicit deletion conditions). No mandatory plans, design handoffs, model checkpoints, delegation, bundled workflow skills, or machine Gates are imposed.

Reusable cross-project R&D workflow skills live outside this package (for example in the standalone `project-workflow-skills` global plugin) rather than being vendored into consumer repositories by `ty-context`. `ty-context skill` is retired in `0.14.0` with explicit migration diagnostics; `init`, `sync`, and `upgrade` never install or delete project-owned skill directories.

## Maintenance and migration

New installation is minimal. Sync updates the managed startup contract and, in default `inline_index: "auto"` mode, refreshes the derived static Context Map block in `AGENTS.md` within safety caps without semantic migration. Explicit schema-5 upgrade retires old capabilities while protecting user modifications, histories, worktrees and active information dependencies. Existing unfinished Context transactions must be resolved through a compatible old recovery tool before switching. Automatic migration preserves exact default body path sets, including legacy graph behavior. Live old requirements requiring removed decoding must be extracted/replaced with provenance before information migration can be called complete.

Validation (`validate-context`) reports supported structural/configuration/path checks only. Ordinary prose links, historical test statements, headings and file length are not proof or blockers. Advisory diagnostics in `doctor` (including `--json` / `--strict`), `context inspect`, and `context for` provide nonblocking visibility into default and on-demand bloat, multi-owner match-set totals, `owns` reachability/blind spots, and inline-map sync drift without altering `validate-context` pass/fail rules. Context transactions keep journals, mutual exclusion, byte/identity comparisons and safe recovery; this is file safety rather than task orchestration.

## Historical boundary

Earlier releases offered Long-Task, DSA/DRA, exact facts, formal handoffs, machine completion and proof/cost governance. The project owner explicitly retired those product promises. Historical artifacts remain ordinary readable material; their old execution rules are not current requirements. Compatibility remains bounded to retirement diagnostics and migration, never a hidden old runtime.

## Verification and stopping

Use ordinary logic, maintenance, key integration/migration and actual tarball consumer tests. Preserve safety checks shared with retired features; remove exclusive tests rather than skip or fake them. Report actual execution and unverified scope. No claim of zero model omission, universal quality or measured speed improvement without appropriate observations. Stop expanding machinery once the approved behavior is implemented and checked.
