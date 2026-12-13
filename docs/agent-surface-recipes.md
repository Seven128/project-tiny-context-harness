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

## Optional Host Path-Triggered Injection (Hooks / Path-Scoped Rules)

By default (`inline_index: "auto"`), `ty-context sync` embeds a compact static Context Map in `AGENTS.md` (within 12 KB map / 20 KB `AGENTS.md` safety caps) so every host sees `owns` routing on Turn 0 without extra tool calls. If your repository grows past the safety cap into 3-layer mode—or you want deterministic push injection on file edits—hosts that support tool hooks or path-scoped rules can wrap `ty-context context for` directly against `project_context/context.toml` without duplicating rules:

- **Pre-edit / pre-read tool hook (e.g. Claude Code `PreToolUse`)**: extract the target file path from the tool input and run `npx --no-install ty-context context for "<path>"` (returning matched owning doc paths/summaries to the agent once per session before edits).
- **Path-scoped host rules (e.g. Cursor `.cursor/rules/*.mdc` `globs` or Claude Code `.claude/rules/` `paths`)**: keep each host rule as a 2-line pointer (`Read project_context/<owner>.md before modifying files matching <glob>.`) rather than copying the Context body into the host rule file.

Keeping `project_context/context.toml` as the single routing source ensures host adapters never drift from durable Context.
