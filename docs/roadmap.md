# Roadmap

This roadmap states the current narrow direction of Tiny Context without promising delivery dates, benchmark wins or feature bloat. See [`PROJECT_SPEC.md`](../PROJECT_SPEC.md) and [`DESIGN_PRINCIPLES.md`](DESIGN_PRINCIPLES.md) for the governing boundaries.

## Current Focus

- Keep the schema-5 package small, reliable and tool-neutral across coding-agent hosts (including Antigravity, Codex, Claude Code, Cursor, Gemini CLI and OpenCode).
- Preserve safe offline-readable Context discovery, recoverable file mutations, structural validation and bounded schema-4 (`0.11.0`) upgrades.
- Keep public docs, canonical managed sources and published tarballs aligned and verified on Windows and Linux.

## Near-Term Improvements (Evidence-Driven)

- Refine `doctor` and `validate-context` diagnostics only where real adoption reports show confusing failure modes.
- Expand or simplify host integration recipes (such as Antigravity `.agents/` workflows) based on actual multi-host usage friction.
- Add small, realistic Context examples showing single-owner boundaries without adding mandatory scaffolding.

## Explicitly Not Planned

- Autonomous coding-agent runtime or multi-agent scheduler.
- Task manager, backlog tracker or issue-state mirror inside Context.
- Restoring retired schema-4 Long-Task workflows, phase gates, role rituals, symbolic compilers or machine completion certificates.
- Semantic code index, vector memory store or claiming `validate-context` proves product quality.
