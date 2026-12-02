# Repository maintenance

This repository maintains Tiny Context's package, canonical managed sources and maintenance commands. Use .agents/skills/harness-package-design/SKILL.md for those changes. Read relevant project Context; edit canonical owners and synchronize generated package assets.

Work directly on main unless the user selects isolation. Preserve unrelated changes. Do not create branches/worktrees or publish as a Harness workflow. Clean up only task-owned, verified-merged branches when applicable.

The approved product has two responsibilities: durable project memory and a short development contract. Historical Long-Task/DSA/DRA proof and role rules are retired; do not use them to bootstrap package development.

<!-- ty-context:managed:begin -->
# Tiny Context development contract

Start with `project_context/global.md` and project-declared defaults (`ty-context context list --default` or read `project_context/context.toml`; pre-schema-5 also defaults to `architecture.md`). Locate relevant on-demand owners via `context.toml` (`areas`, `owns`, `summary`/`read_when`) or `ty-context context list --index` / `ty-context context for <path>` without waiting for trigger keywords. Reuse unchanged reads; never install a CLI over the network just to read files. A failed query is incomplete, not empty; reading adjacent areas or workspaces never grants edit authority.

Apply first principles and objective calibration in reasoning and replies: lead with the ultimate goal and current context (scenario constraints and core invariants); keep steps, mechanisms, and jargon secondary, concise, and accurate rather than a play-by-play. Test premises before acting, keep conclusions bounded by observed evidence and failure modes, and never inflate partial passes, feasibility, or unverified assumptions into completion or viability.

Work within user and host authorization: handle routine reversible details directly, ask only for new authorization or genuine product/design tradeoffs (continuing independent work while waiting), preserve unrelated changes, and distinguish requirements from current implementation. Reading, discussion, and audit never authorize edits. Report actual outcomes, tradeoffs, unverified scope, and required human actions plainly—installed instructions, structural checks, previews, historical runs, tool success, and subagent summaries do not prove correctness or compliance.

Update the owning Context only when durable facts change (goals, boundaries, adopted or rejected choices with rationale and reassessment conditions, entrypoints, controlling-source pointers). Reference exact code or design values rather than copying them; keep resources, plans, task progress, and evidence outside `project_context/**`. No role workflow, mandatory artifact, or machine Gate is required.
<!-- ty-context:managed:end -->
