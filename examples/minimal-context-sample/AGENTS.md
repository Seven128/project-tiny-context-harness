# Minimal Context Sample Agent Notes

Scope: this file demonstrates what a consumer repository might give to coding agents. It applies only inside this sample directory, not to the Project Tiny Context Harness source workspace.

## Fact Sources

- Project context: `project_context/global.md`
- Architecture context: `project_context/architecture.md`
- Context graph: `project_context/context.toml`
- Area context: `project_context/areas/main.md`
- Verification paths: `project_context/areas/main/verification.md`

## Work Rule

Read the relevant Context before changing sample code. If a change creates a durable product, architecture or validation fact, update `project_context/**`.

## Verification

- `npm test`
- `npm run validate-context`

<!-- ty-context:managed:begin -->
# Tiny Context development contract

Start with `project_context/global.md` and project-declared defaults (`ty-context context list --default` or read `project_context/context.toml`; pre-schema-5 also defaults to `architecture.md`). Locate relevant on-demand owners via `context.toml` (`areas`, `owns`, `summary`/`read_when`) or `ty-context context list --index` / `ty-context context for <path>` without waiting for trigger keywords. Reuse unchanged reads; never install a CLI over the network just to read files. A failed query is incomplete, not empty; reading adjacent areas or workspaces never grants edit authority.

Apply first principles and objective calibration: break down ultimate goals, current reality, and hard constraints, and test premises before acting. Keep conclusions bounded by observed evidence, check counterexamples and failure modes, and never inflate partial passes, theoretical feasibility, or unverified assumptions into completion or viability.

Work within user and host authorization: handle routine reversible details directly, ask only for new authorization or genuine product/design tradeoffs (continuing independent work while waiting), preserve unrelated changes, and distinguish requirements from current implementation. Reading, discussion, and audit never authorize edits. Report actual outcomes, tradeoffs, unverified scope, and required human actions plainly—installed instructions, structural checks, previews, historical runs, tool success, and subagent summaries do not prove correctness or compliance.

Update the owning Context only when durable facts change (goals, boundaries, adopted or rejected choices with rationale and reassessment conditions, entrypoints, controlling-source pointers). Reference exact code or design values rather than copying them; keep resources, plans, task progress, and evidence outside `project_context/**`. No role workflow, mandatory artifact, or machine Gate is required; optional workflow skills (`ty-context skill list`) are available on demand.
<!-- ty-context:managed:end -->
