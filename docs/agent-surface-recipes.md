# Agent Surface Recipes

Project Tiny Context Harness is tool-neutral. The durable memory contract stays identical across coding-agent hosts:

- root `AGENTS.md` (short managed development contract + project-local rules)
- `project_context/global.md` and `project_context/context.toml` (plus optional `architecture.md` and sparse `areas/**/*.md`)
- `npx --no-install ty-context validate-context`

The optional harness folder only decides where `config.yaml` lives (default `.agent/`). It does not create a second memory source per host.

## Quick Setup

Install the package once (`npm install --save-dev project-tiny-context-harness`), then initialize for your host surface:

**Antigravity (AGY)** — natively reads root `AGENTS.md` and `.agents/` (the default `.agent/` folder is also recognized):

```sh
npx --no-install ty-context init --harness-folder .agents
npx --no-install ty-context validate-context
```

Place project-owned Skills under `.agents/skills/<skill-name>/SKILL.md`, or bridge an existing `.codex/skills` directory via `.agents/skills.json` (each entry is scanned one level deep). Keep root `AGENTS.md` under 24,000 bytes and avoid duplicating the startup contract in `GEMINI.md`.

**Other agent hosts** — use the default `.agent/` or select an optional folder name at `init` time:

```sh
npx --no-install ty-context init --harness-folder .codex     # Codex
npx --no-install ty-context init --harness-folder .claude    # Claude Code
npx --no-install ty-context init --harness-folder .cursor    # Cursor
npx --no-install ty-context init --harness-folder .gemini    # Gemini CLI
npx --no-install ty-context init --harness-folder .opencode  # OpenCode / Cline / Roo
```

For an existing repository, add `--adopt`. Changing an existing installation's harness root requires separate migration rather than re-running `init` with a different folder.

## Sharing One Repo Across Tools

Keep one shared durable memory source:

- Keep `AGENTS.md` as the startup contract and `project_context/**` as durable project facts.
- If a host uses its own entrypoint (`CLAUDE.md`, `GEMINI.md`, Cursor rules), keep host-specific preferences there and route back to `AGENTS.md` and `project_context/**` rather than duplicating project facts.
- Run `npx --no-install ty-context doctor` to inspect observable startup shadowing (`AGENTS.override.md`, coexisting `GEMINI.md`, or `AGENTS.md` exceeding 24,000 bytes).

Avoid splitting project memory into per-tool folders (`.codex/project_context/**`, `.claude/project_context/**`, `.cursor/project_context/**`); duplicated memory drifts immediately.
