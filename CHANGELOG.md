# Changelog

All notable changes to **Tiny Context** (`project-tiny-context-harness`) are documented here.
For full release artifacts and tags, see [GitHub Releases](https://github.com/Seven128/project-tiny-context-harness/releases).

## [0.17.0] - 2026-12-28

### Changed
- **Separated soft footprint `advisories` from actionable `warnings` in `doctor`**: `DoctorReport` now exposes a dedicated `advisories: string[]` field (printed as `advisory:` lines in text mode and never failing `doctor --strict`) for soft footprint budgets (`16 KB` total default startup, `24 KB` on-demand single file, `32 KB` multi-owner match set with largest-file targeting, and shared hotspot ancestors). Removed the default `6 KB` per-default-file cap (which pressured agents to shave words out of a single coherent `global.md` even when total startup was well under `16 KB`; `--context-file-soft-budget` remains supported as an opt-in advisory override). Actionable `warnings` (failing under `--strict`) are reserved for real hazards: `>= 45 KB` single-read truncation window on any default or on-demand file, `> 24 KB` heavy total default startup footprint (`--context-total-warning-budget`), `AGENTS.md > 24 KB`, inline-map drift / `< 1 KB` headroom, broken internal links/`#anchor`s, and `owns`/`archive`/host-shadowing defects.
- **Lossless-first anti-compression, verified deduplication, `topic-only` sub-topic splitting, and blast-radius guardrail in L0 contract**: updated `AGENTS_CORE.md` (~4.6 KB / ~1,190 tokens), `doctor`, `context inspect`, and `context for` to forbid shortening/paraphrasing live rules or trimming unrelated small files just to clear a soft byte budget (preferring staying above a soft target over losing live facts), require verifying that the destination owner preserves every constraint before removing a suspected duplicate, keep default files like `global.md` unsplit horizontally (offloading non-global rules to on-demand owners instead), guide `routing = "topic-only"` docs to split by independent sub-topic rather than `owns`, and trace callers, consumers, and affected Context owners before changing shared code, interfaces, schemas, CLI flags, or paths to bound blast radius and preserve compatibility unless breaking changes are explicitly authorized.

## [0.16.2] - 2026-12-21

### Changed
- **Proactive Context deletion, whole-file retirement, and anti-false-deletion boundary in L0 contract**: updated `AGENTS_CORE.md` (~3.9 KB / ~990 tokens) so updating durable Context explicitly includes proactively deleting statements that are superseded, meet their deletion condition, describe removed features/traps, or are now enforced in executable code—rather than leaving stale caveats, rewriting retired notes as history, or waiting for file bloat (Git owns history). Clarified whole-file retirement (delete the file, remove its `context.toml` entry and incoming links, and sync `AGENTS.md`, reserving `role = "archive"` with no `owns` only for intentional offline reference) and added an objective verification guardrail: verify in code and current facts that a deletion premise is truly gone before deleting—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain.
- **Actionable `stale_owns` retirement advice in `doctor` & aligned guides**: updated `doctor` stale-`owns` warnings to advise updating `owns` or deleting the retired Context file and its `context.toml` entry when the governed scope is retired; synced `PROJECT_SPEC.md`, `docs/DESIGN_PRINCIPLES.md`, `docs/adopt-existing-repo.md`, `docs/faq.md`, `README.md`, `README.zh-CN.md`, and `examples/minimal-context-sample/AGENTS.md`.

## [0.16.1] - 2026-12-14

### Changed
- **Code-invisible content filter & anti-code-comment guardrail in L0 contract**: updated `AGENTS_CORE.md` (~3.2 KB / ~820 tokens), the `init` `global.md` template, and `doctor` / `context inspect` / `context for` oversized-file advisories to require that code-related Context record only what reading the code cannot show—with concrete examples (rejected alternatives such as skipping a cache after a stale-read bug, hidden runtime/build/platform traps such as unwrapped layout nodes or closure leaks, and soft-target vs. hard-cap intent)—while never narrating code flows, symbol/flag inventories, or copying code/design values. Explicitly clarified that moving mechanical invariants to code means **executable** code (shared constants, types, lint, assertions, or tests) and **never turning or moving durable Context into code comments**.
- **Updated design principles, adoption guide, FAQ, and READMEs**: added concrete contrast tables and guidance distinguishing Context (code-invisible intent), executable code, and code comments across `docs/DESIGN_PRINCIPLES.md`, `docs/adopt-existing-repo.md`, `docs/faq.md`, `PROJECT_SPEC.md`, `README.md`, and `README.zh-CN.md`, and aligned 4-tier inline Context Map (`full` → `core` → `compact` → `outline`) documentation across public guides.

## [0.16.0] - 2026-12-14

### Added
- **Authoring readability & anti-shorthand guidance**: refined `AGENTS_CORE.md` (~2.8 KB) and `doctor` / `context inspect` / `context for` oversized-file advisories so agents write clear, self-contained prose for zero-context fresh sessions—locating and replacing/deleting superseded statements in place, and pruning stale history, moving mechanical invariants to code, or splitting by `owns` under budget pressure rather than compressing into cryptic telegraph shorthand.
- **Explicit `routing = "topic-only"` for repo-wide cross-cutting docs**: added optional `routing = "path" | "topic-only"` to `[[context]]` in `project_context/context.toml` (and `ty-context context register --routing`), validated against conflicting `owns`, rendered as `[topic; <role>]` in the inline Context Map, and counted cleanly in `doctor` without false-positive `unowned_constraint_nodes` noise.
- **Inline Context Map `owns` folding, 4-tier degradation (`full` → `core` → `compact` → `outline` → pure 3-layer), & headroom warning**: `ty-context sync` now deterministically folds shared directory prefixes and trailing `/**` wildcards into single-level brace globs (never nested braces, guaranteed strictly shorter) in `AGENTS.md`. When a growing repository exceeds the `12 KB` map or `20 KB` total `AGENTS.md` safety caps, `sync` steps down gracefully across four observable tiers before removing the inline block: `core` defers low-frequency unowned `verification`/`deployment` runbooks behind one folder-grouped pointer line to `context.toml` (accepting lower passive update visibility on those operational docs to keep all `owns`-anchored code modules and cross-cutting owners 1-hop), `compact` additionally truncates verbose inline summaries to 72 characters without truncating paths or `owns`, `outline` preserves a compact (~1 KB) coarse signpost of defaults, areas, top-level owned code prefixes with doc counts, cross-cutting topic paths, and deferred operational folders so 3-layer lookup still has turn-1 discoverability, and only if even `outline` exceeds the caps does `sync` fall back to pure 3-layer mode. The active tier is recorded in `doctor` (`--json` and text), `sync` notices, and the Context Map heading when stepped down, alongside `< 1 KB` cap headroom warnings.
- **Advisory intra-`project_context/**` Markdown link & `#anchor` checks in `doctor`**: scans active registered/core Context docs via `mdast` (skipping code spans, fenced blocks, external URLs, links outside `project_context/**`, and `archive` sources) to catch broken relative links and missing GFM/CJK/HTML `#anchor` fragments after splitting files, without altering `validate-context` hard errors.
- **Match-set per-file/shared-ancestor attribution & stale static `owns` checks in `doctor`**: `oversized_match_sets` now reports per-file byte sizes and calls out shared parent/area docs repeatedly consuming budget across multiple hotspots (`shared_hotspot_ancestors`), and `stale_owns` warns when an active `owns` static path prefix no longer exists on disk.

### Fixed
- **Complete `role = "archive"` isolation**: excluded `archive` entries from active `doctor` `on_demand_summary` counts/totals/largest/oversized checks, health probes, and routine `context for` path/query routing (preserving direct path targeting), while adding an explicit `archive_with_owns` advisory when an archived node still declares `owns`.

## [0.15.0] - 2026-12-13

### Added
- **Auto-bounded 2-layer inline Context Map (`inline_index: "auto"` default)**: `ty-context sync` now automatically embeds a static Context Map (`<!-- ty-context:index:begin/end -->`, containing defaults, paths, full `owns`, and 1-line summaries—excluding volatile byte/token counts and `archive` nodes) into `AGENTS.md` whenever on-demand nodes exist and stay within safety caps (`<= 12 KB` map and `<= 20 KB` total `AGENTS.md`), giving medium repos 1-hop direct module lookup and automatically falling back to 3-layer `context.toml` / `context for` lookup past the caps (or when `inline_index: false` is set in config).
- **On-demand & routing health diagnostics in `doctor` (`--json` included)**: added `--json`, `--on-demand-file-soft-budget` (default `24 KB`, with `45 KB` single-read truncation warnings), `--context-match-soft-budget` (default `32 KB` multi-owner match-set totals derived from manifest probes without full-repo scanning), `owns`-less constraint-role warnings (counting `verification`/`deployment` in info only and ignoring `archive`), catch-all `owns` warnings, and inline Context Map sync drift checks—all nonblocking unless `--strict` is selected, without changing `validate-context`.
- **Reading-window & blind-spot advisories in `context for` and `context inspect`**: surfaces oversized matched owners (`[large]` / `[large; >45KB read window]`), combined matched totals, `unowned_target` / `broad_fallback_target` hints on queried or `--git-diff` paths, and per-node `est_tokens` / `advisories` in `context inspect`.
- **Context pruning & host hook guides**: added a 3-step Context Pruning Audit in `docs/adopt-existing-repo.md` and thin host `PreToolUse` / path-scoped rule recipes in `docs/agent-surface-recipes.md`.

### Changed
- **Refined L0 `AGENTS.md` managed contract**: updated `AGENTS_CORE.md` to support both 2-layer synced Context Maps and 3-layer lookup, emphasize reading oversized matched owners across chunks, prefer enforcing mechanical invariants in code (shared constants, types, lint, or tests) over prose, keep Context decoupled from code comments, colocate irreducible performance/memory/lifecycle/budget constraints with `owns`-anchored owners (scope → prevented cost → reassessment/deletion condition), and revise/prune Context in place rather than appending dated changelogs.
- **Updated product spec & design principles**: documented the 2-layer vs. 3-layer trade-off, code vs. `grep` vs. Tiny Context vs. RAG boundaries, and awareness-over-rigidity rationale in `PROJECT_SPEC.md`, `docs/DESIGN_PRINCIPLES.md`, `docs/faq.md`, and READMEs.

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
