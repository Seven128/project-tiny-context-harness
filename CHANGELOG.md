# Changelog

All notable changes to **Tiny Context** (`project-tiny-context-harness`) are documented here.
For full release artifacts and tags, see [GitHub Releases](https://github.com/Seven128/project-tiny-context-harness/releases).

## [0.14.1] - 2026-12-02

### Added
- **Git diff owner routing**: added `--git-diff`, `--staged`, and `--base <ref>` to `ty-context context for` so developers and CI can deterministically resolve which Context owners govern changed paths before committing or opening a PR (fails closed outside git repos or on invalid refs).
- **Zero-dependency & Obsidian comparison docs**: documented zero-install / `npx` usage for non-Node repos (Python, Go, Rust, etc.) and clarified how repo-native Tiny Context complements personal knowledge vaults like Obsidian.
- **Revamped storefront & npm README**: added light/dark Hero and L0–L3 architecture SVGs, a real v0.14 terminal demo GIF, badges, real CLI outputs, and root `CHANGELOG.md`.

### Changed
- **Refined L0 `AGENTS.md` managed contract**: clarified that first-principles and objective calibration apply in both reasoning and replies—leading with the ultimate goal and current context while keeping steps, mechanisms, and jargon secondary and concise.

## [0.14.0] - 2026-11-30

### Changed
- **Decoupled cross-project workflow skills**: moved the 5 reusable R&D workflow skills (`solution-research`, `design-resource`, `durable-goal`, `development-execution`, `handoff`) into the standalone global companion repository [`project-workflow-skills`](https://github.com/Seven128/project-workflow-skills) so Tiny Context stays focused purely on repo-bound project memory (`AGENTS.md` + `project_context/**` + `context.toml` + `validate-context`/`doctor`).
- **Retired `ty-context skill`**: invoking `ty-context skill ...` now exits non-zero with clear migration guidance pointing to `project-workflow-skills`.
- **Non-destructive upgrade (`sync-only`)**: upgrading from `0.13.x` never deletes any existing project skills directory during `init`, `sync`, or `upgrade`.

## [0.13.1] - 2026-11-30

### Fixed
- Added fail-closed provenance checks for managed updates.
- Preserved CRLF line endings cleanly on Windows during `ty-context sync`.
- Improved CLI flag parsing and published npm Trusted Publishing release.

## [0.13.0] - 2026-11-30

### Added
- **Progressive L1 Context Discovery**: added `ty-context context list --index` (1-line-per-file map with estimated token counts) and `ty-context context for <path> [--query] [--with-defaults]` for deterministic path-to-owner routing via `[[context]].owns` globs and `[[areas]].root`.
- **Ultra-compact L0 startup contract**: slimmed the managed `AGENTS.md` contract block to ~500 tokens (~2 KB) while preserving first-principles calibration, authorization boundaries, and offline-first reading rules.
- **Advisory default-footprint budgets in `doctor`**: warns on per-file (6 KB) and total default body (16 KB) soft budgets with estimated token counts, plus `AGENTS.md` > 24 KB and config-shadowing risks (`AGENTS.override.md`, coexisting `GEMINI.md`).
- Hardened npm Trusted Publishing workflow for automated provenance-backed releases.

## [0.12.1] - 2026-11-29

### Added
- Support for repo-native design resources declared via `<!-- ty-context-controlling-source domain="design" path="..." -->`.
- Canonical root comparisons for controlling-source path safety checks.
- Simplified repository documentation and Antigravity (`.agents`) surface recipes.

## [0.12.0] - 2026-11-28 (Schema 5)

### Changed
- **Converged on Minimal Context (Schema 5)**: distilled the product down to durable project memory, safe recoverable file maintenance (`context-mutation-journal-v3`), structural validation, and a short development contract.
- **Retired legacy workflow ceremony**: removed Long-Task orchestration, DSA/DRA formal proof ledgers, symbolic compilers, role workflows, and default Hook/Makefile/CI scaffolding.
- **Explicit schema-4 upgrade path**: added `ty-context upgrade --check` and `ty-context upgrade --sessions-stopped` with automatic backup preservation from the pinned `0.11.0` schema-4 baseline.

## [0.11.0] - 2026-09-01

- Final pinned **Schema 4** baseline release (retained as the compatibility baseline for explicit Schema-4 → Schema-5 migration tests and legacy journal recovery).
