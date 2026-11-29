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

Put in `project_context/**`:
- project goal and explicit non-goals
- ownership, dependency and lifecycle boundaries
- confirmed user decisions with rationale and reassessment conditions
- repeatable validation and operational entrypoints

Keep outside `project_context/**`:
- full user docs, API references, release logs and issue backlogs
- task progress, one-off test outputs and debugging transcripts
- visual design files, prototypes and generated exports (keep them outside Context and link from their owning Context when adopted)

## 4. Validate and Sanity-Check Recovery

Run structural checks:

```sh
npx --no-install ty-context validate-context
npx --no-install ty-context doctor
```

Then start a fresh agent session and verify it can recover the project's real goal, non-goals, ownership boundaries and validation commands from `AGENTS.md` + `project_context/**` without rescanning the whole repository. Structural validation checks paths and explicitly declared local dependencies—not factual truth or product correctness.
