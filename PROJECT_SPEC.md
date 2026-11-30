# Tiny Context product design

Tiny Context preserves project-specific information and supplies a short automatically applicable development contract. It helps an agent recover intent and maintain files; it does not prescribe an entire engineering workflow.

For the underlying design philosophy, trade-offs, retired-mechanism lessons and spec restraint rules, see [`docs/DESIGN_PRINCIPLES.md`](docs/DESIGN_PRINCIPLES.md).

## Durable memory

Keep difficult-to-recover goals, non-goals, responsibilities, dependency and lifecycle boundaries, user decisions, rationale, operational entrypoints and references. Code owns exact implementation. Existing design sources remain useful without a formal adoption state machine. No task ledger, fixed headings or claims of fact correctness from structural validation.

Default reading starts with global.md and project-declared selections. Catalog owns selection, progressive L1 indexing (`summary` and `owns` path patterns via `context list --index` and `context for`) and diagnostics; direct file reading works without CLI/network installation. Areas and workspace organization remain optional and sparse. Relevant dependencies expand reading, never authorization to edit.

## Development contract and optional skills

The always-on startup block in `AGENTS.md` stays ultra-compact (~2 KB / ~500 tokens): progressive Context discovery, first-principles & evidence-calibrated judgment, authorization/honesty boundaries, and single-owner durable memory maintenance. No mandatory plans, design handoffs, model checkpoints, delegation or machine Gates are imposed.

Projects that want structured, reusable engineering procedures can opt in to 5 progressive workflow Skills shipped in the package (`solution-research`, `design-resource`, `durable-goal`, `handoff`, `development-execution`) via `ty-context skill list`, `ty-context skill install`, and `ty-context skill update`. Installed skills remain project-owned and are never auto-installed or overwritten by `init`, `sync`, or `upgrade`; each skill reserves a project-owned `local/` adapter slot (`<skill>/local/**`) that upstream updates strictly preserve untouched.

## Maintenance and migration

New installation is minimal. Sync updates managed instructions without semantic migration. Explicit schema-5 upgrade retires old capabilities while protecting user modifications, histories, worktrees and active information dependencies. Existing unfinished Context transactions must be resolved through a compatible old recovery tool before switching. Automatic migration preserves exact default body path sets, including legacy graph behavior. Live old requirements requiring removed decoding must be extracted/replaced with provenance before information migration can be called complete.

Validation reports supported structural/configuration/path checks only. Ordinary prose links, historical test statements, headings and file length are not proof or blockers. Context transactions keep journals, mutual exclusion, byte/identity comparisons and safe recovery; this is file safety rather than task orchestration.

## Historical boundary

Earlier releases offered Long-Task, DSA/DRA, exact facts, formal handoffs, machine completion and proof/cost governance. The project owner explicitly retired those product promises. Historical artifacts remain ordinary readable material; their old execution rules are not current requirements. Compatibility remains bounded to retirement diagnostics and migration, never a hidden old runtime.

## Verification and stopping

Use ordinary logic, maintenance, key integration/migration and actual tarball consumer tests. Preserve safety checks shared with retired features; remove exclusive tests rather than skip or fake them. Report actual execution and unverified scope. No claim of zero model omission, universal quality or measured speed improvement without appropriate observations. Stop expanding machinery once the approved behavior is implemented and checked.
