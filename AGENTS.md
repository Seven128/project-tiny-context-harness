# Repository maintenance

This repository maintains Tiny Context's package, canonical managed sources and maintenance commands. Use .agents/skills/harness-package-design/SKILL.md for those changes. Read relevant project Context; edit canonical owners and synchronize generated package assets.

Work directly on main unless the user selects isolation. Preserve unrelated changes. Do not create branches/worktrees or publish as a Harness workflow. Clean up only task-owned, verified-merged branches when applicable.

The approved product has two responsibilities: durable project memory and a short development contract. Historical Long-Task/DSA/DRA proof and role rules are retired; do not use them to bootstrap package development.

<!-- ty-context:managed:begin -->
# Tiny Context development contract

Start with `project_context/global.md` and project-declared defaults (`default_files`, default areas, or the synced Context Map below). Locate relevant on-demand owners from the synced Context Map in this file when present, or via `project_context/context.toml` (`areas`, `owns`, `summary`/`read_when`) / `ty-context context for <path>` without waiting for trigger keywords; read oversized matched owners completely across chunks rather than skimming past constraints. Reuse unchanged reads; never install a CLI over the network just to read files. A failed query is incomplete, not empty; reading adjacent areas or workspaces never grants edit authority.

Apply first principles and objective calibration in reasoning and replies: lead with the ultimate goal and current context (scenario constraints and core invariants); keep steps, mechanisms, and jargon secondary, concise, and accurate rather than a play-by-play. Test premises before acting, keep conclusions bounded by observed evidence and failure modes, and never inflate partial passes, feasibility, or unverified assumptions into completion or viability.

Work within user and host authorization: handle routine reversible details directly, ask only for new authorization or genuine product/design tradeoffs (continuing independent work while waiting), preserve unrelated changes, and distinguish requirements from current implementation. Reading, discussion, and audit never authorize edits. Report actual outcomes, tradeoffs, unverified scope, and required human actions plainly—installed instructions, structural checks, previews, historical runs, tool success, and subagent summaries do not prove correctness or compliance.

Update the owning Context in place only when durable facts change—locate and replace or delete superseded statements rather than appending dated changelogs (leave history to Git). Write clear, self-contained prose for a zero-context fresh session with explicit scope, conditions, exceptions, prevented cost, and reassessment/deletion condition; never compress into cryptic shorthand or slash-jargon to fit a byte budget—when an owner grows large, prune stale history or code-readable restatements, move mechanical invariants to code, or split by `owns`. For code-related facts, record only what reading the code cannot show—such as rejected alternatives (e.g., skipping a cache after a stale-read bug), hidden runtime/build/platform traps (e.g., unwrapped layout nodes or closure leaks), soft-target vs. hard-cap intent, non-goals, entrypoints, controlling-source pointers, and non-obvious performance, memory, lifecycle, or payload/budget constraints—never narrating code flows, symbol/flag lists, or copying code/design values (reference them instead). Prefer enforcing mechanical invariants in code (executable shared constants, types, lint, or tests) rather than repeating them in prose, and never turn or move durable Context into code comments; keep durable non-code facts in their `owns`-anchored module, runtime-host, or shared-contract owner (not pathless global grab-bags). Keep resources, plans, task progress, and evidence outside `project_context/**`. No role workflow, mandatory artifact, or machine Gate is required.
<!-- ty-context:managed:end -->

<!-- ty-context:index:begin -->
## Context Map (`project_context/context.toml`)

All paths are under `project_context/`. Read defaults first, then open only the on-demand owners matching your edited paths or topic (`ty-context context for --git-diff` checks batch changes).

- Defaults: `architecture.md`, `areas/harness-package.md` (`packages/ty-context`), `global.md`
- `areas/harness-package/contracts/package-managed-surfaces.md` [owns: .agents/ty-context-managed/**, packages/ty-context/source-mappings.yaml, packages/ty-context/src/lib/{init.ts,package-source.ts,retirement-*.ts,sync-engine.ts,upgrade.ts}] — Managed asset sync, init/sync boundaries, skill command retirement, and schema-4 retirement
- `areas/harness-package/contracts/temporary-content-governance.md` [owns: packages/ty-context/src/lib/{context-export.ts,maintenance-*.ts,source-pack-*.ts}] — Temporary export, backup, lock, and redaction boundaries outside durable Context
- `areas/harness-package/contracts/workflow-contract.md` [owns: .agents/ty-context-managed/agents/**, packages/ty-context/src/{commands/doctor.ts,lib/doctor.ts}] — Short AGENTS.md development contract boundaries
- `areas/harness-package/decision-rationale/minimal-context.md` [owns: PROJECT_SPEC.md, docs/DESIGN_PRINCIPLES.md] — Why schema 5 retired workflow machinery and how product spec restraint is maintained
- `areas/harness-package/foundation/context-model.md` [owns: packages/ty-context/src/lib/{context-catalog/**,context-controlling-source.ts,context-create/**,context-inspect/**,context-manifest*,context-markdown/**,context-move/**,context-mutation/**,context-register/**,validators.ts}] — Catalog discovery, progressive index/routing metadata, controlling sources, and file mutation invariants
- `areas/harness-package/implementation-index.md` [owns: packages/ty-context/src/{cli.ts,commands/**}] — High-level code entrypoint map for packages/ty-context and managed assets
- `areas/harness-package/verification.md` [owns: tests/ty-context/**, tools/{build_package.mjs,prepare_schema4_fixture.mjs}] — Build, regression suite, source parity, pinned schema-4 fixture, and tarball verification commands
<!-- ty-context:index:end -->
