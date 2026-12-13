# Adopt An Existing Repository

Use this guide when a repository already has code, tests, documentation or agent rules. The goal is to add durable project memory without imposing a staged workflow.

## 1. Inspect Existing Agent Surfaces

Skim existing instruction and project-fact files first:

- `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.agents`, `.cursor/rules`, `.opencode`, `.gemini`, `.codex`, `.github/copilot-instructions.md`
- `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/**`
- Existing test, lint and release commands in `package.json` or CI

Tiny Context preserves surrounding prose in `AGENTS.md` and leaves existing project files untouched. It does not replace project tests, review or CI.

## 2. Initialize Non-Destructively

Requires Node.js 24 or newer:

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init --adopt
npx --no-install ty-context validate-context
```

Plain `init --adopt` adds only:

```text
AGENTS.md                   # appends the managed contract block; preserves user prose
.agent/config.yaml          # or your chosen --harness-folder (e.g. .agents)
project_context/
  context.toml
  global.md
```

Architecture, Areas, verification files and design resources are optional—add them only when durable non-code facts justify separate owners.

## 3. Keep One Shared Memory Contract

Keep durable project facts in one place (`AGENTS.md` + `project_context/**`):

- `CLAUDE.md` / `GEMINI.md`: avoid duplicating project facts; if present, keep host-specific notes minimal and point back to `AGENTS.md` and `project_context/**`.
- Cursor rules: keep editor-specific behavior there, not a second copy of architecture or non-goals.
- Antigravity / OpenCode / Gemini / Codex folders: use them for host config and project Skills, not separate project memory.

Put in `project_context/**` (edited and pruned in place; leave history to Git):
- project goal and explicit non-goals
- ownership, dependency and lifecycle boundaries
- confirmed user decisions and irreducible performance, memory, lifecycle, or payload/budget constraints anchored via `owns` (module, runtime-host, or shared-contract owner), each with scope, prevented cost, and reassessment or deletion conditions
- repeatable validation and operational entrypoints

Keep outside `project_context/**`:
- code restatements, symbol inventories, and mechanical invariants enforceable via shared constants, types, lint, or build/test assertions (enforce those in code and delete the prose)
- full user docs, API references, release logs, dated append-only change logs, and issue backlogs
- pathless global optimization grab-bags detached from `owns`-routed owners
- task progress, one-off test outputs and debugging transcripts
- visual design files, prototypes and generated exports (keep them outside Context and link from their owning Context when adopted)

## 4. Context Pruning Audit (3-Step Slimming)

When adopting or slimming an existing repository whose docs have grown large, run `npx --no-install ty-context doctor --json` to locate oversized nodes and `owns`-less constraint docs, then classify statements in three passes:

1. **Restates code, types, or dated history → delete**: rely on `grep`/code-search for current implementation and Git for history.
2. **Enforceable mechanically → move to code and delete prose**: turn cross-file cap sync (e.g., matching list limits and cache LRU limits), dependency rules, or payload budgets into shared constants, types, lint rules, or lightweight assertions.
3. **Irreducible judgment, non-goal, or unknown-unknown pitfall → keep concisely in place**: place it in the `owns`-anchored module, runtime-host, or shared-contract owner with **scope → prevented cost → reassessment/deletion condition**.

After editing `project_context/context.toml`, run `npx --no-install ty-context sync` to refresh the derived 2-layer Context Map inside `AGENTS.md` (enabled by default in `inline_index: "auto"` mode within the 12 KB map / 20 KB `AGENTS.md` safety caps; set `inline_index: false` in `<harness-root>/config.yaml` to stay in 3-layer mode).

## 5. Validate and Sanity-Check Recovery

Run structural checks:

```sh
npx --no-install ty-context validate-context
npx --no-install ty-context doctor
```

Then start a fresh agent session and verify it can recover the project's real goal, non-goals, ownership boundaries and validation commands from `AGENTS.md` + `project_context/**` without rescanning the whole repository. Structural validation checks paths and explicitly declared local dependencies—not factual truth or product correctness.
