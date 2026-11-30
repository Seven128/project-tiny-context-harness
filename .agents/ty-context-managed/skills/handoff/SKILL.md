---
name: handoff
description: "Handle two transition scenarios: (1) after research or UI/UX settlement, incrementally fold user-confirmed decisions and adopted designs into the unique plan and affected Context under durable-goal rules; (2) when switching sessions mid-development, save resumable progress and evidence, perform bounded cleanup of completed plan sections and temp files, and output a copy-ready continuation prompt."
---

# Plan settlement and session handoff

Bridge between sessions cleanly—preserving complete requirements, updating settled artifacts when authorized, removing obsolete temporary weight, and delivering a single copy-ready continuation prompt. **Stop at the handoff point**: do not continue executing the task or auto-start a new session.

**Project-local adapter (`local/`)**: If `local/` exists in this skill directory (e.g., `local/adapter.md` or `local/*.md`), read it for project-specific handoff paths, cleanup exclusions, and host/mode overrides. Keep project customizations inside `local/` rather than editing upstream files so `ty-context skill update` preserves them untouched.

## 1. Scenario-based authorization

Determine which scenario applies before editing any plan or deleting anything:

- **Scenario 1 (Post-research / post-UIUX settlement)**: When the current thread produced user-confirmed new/revised requirements, product logic decisions, or adopted designs, invoking `handoff` authorizes incrementally folding **only those confirmed additions/revisions** into the unique plan and affected Context under [durable-goal](../durable-goal/SKILL.md) rules (including its technical delta table where applicable), plus the bounded cleanup below. **Untouched approved scope and direction remain locked.**
- **Scenario 2 (Mid-development session switch)**: When no new plan settlement occurred, save current progress and evidence, perform bounded cleanup (including deleting verified-completed obsolete plan execution paragraphs), and generate the continuation prompt. Do **not** alter remaining approved plan scope, architecture, requirements, dependencies, or acceptance criteria.

If triggered loosely by a "summarize" phrase, confirm intent before editing plans or cleaning files. Discussing or editing this skill performs no handoff or cleanup.

## 2. Save complete recovery state first

Follow the task's existing unique index, plan, state/handoff, and evidence files (create under the project's task folder per `durable-goal` if missing; keep handoffs and logs outside `project_context/**` and skill folders).

1. **Reconcile requirement deltas**: Compare current conversation against prior active requirements; latest explicit user wording wins. Mark invalidated obligations obsolete and remove them from active todos. Place newly added unfinished product requirements ahead of existing backlog items (with explicit prerequisites), ordering the rest by dependency.
2. **Preserve full recovery facts** (write and read back before any cleanup):
   - Complete goal, deliverables, active constraints, exceptions, authorization scope, and acceptance criteria.
   - Absolute workspace path, branch constraints, current branch, and ownership of uncommitted changes (never mistake WIP for temp clutter).
   - Links to unique plan, owning Context, adopted design/data sources, and key code/consumer entrypoints (keep rationale and reassessment triggers at their original owners).
   - Completed module outcomes with evidence pointers, remaining obligations, exact `FAILED` / `UNKNOWN` / `MISSING` states, blockers, and one concrete next action (reuse valid evidence; do not rerun full suites merely for handoff).
   - Queryable IDs, known external effects, and recovery steps for any in-flight/non-idempotent operations; never store plaintext secrets.
3. **Settle active helpers**: Collect written outputs from any task-owned subagents or background jobs before finalizing handoff files, then close helpers no longer needed without touching unrelated processes.

## 3. Bounded cleanup

Audit only task-scoped temp/generated artifacts (including gitignored output/cache folders) and the current plan—never run broad sweeps or touch unrelated worktrees/user data:

- **Keep or relocate**: Preserve source originals, checkpoints, evidence, and reusable intermediates in stable task/project locations; update and verify links if moved.
- **Clean finished temp files**: Delete only after confirming the artifact's purpose ended, no live consumer depends on it, and necessary info is saved and read back. Verify exact resolved paths, links, and ownership; use recoverable OS deletion (Recycle Bin on Windows) unless the file is explicitly regenerable temp/cache or Git-recoverable. Skip anything with unclear ownership.
- **Prune completed plan noise**: **Actually delete** execution paragraphs whose completion is backed by evidence and no longer needed by remaining work (strikethrough or folding is not pruning). Retain all active requirements, remaining obligations, dependencies, and acceptance criteria. Keep a reversible pre-edit copy or Git baseline, and read back diffs after pruning.

## 4. Output the continuation prompt

1. Briefly summarize what was achieved, what remains toward the final goal, any material shift in outcome/cost/efficiency, cleanup actions taken, and recovery file links.
2. If tailoring the next session for host-specific execution modes (such as Antigravity's ordinary chat vs. `/goal` vs. `/swarm` by user token preference and task shape), read [host execution modes](references/host-modes.md).
3. Emit **one compact, self-contained copyable code block** with all placeholders replaced by real values:
   - **Structured goal header**: (a) Final goal & this turn's concrete scope/milestone; (b) Workspace absolute path, branch/file boundaries, exclusions, and project red lines; (c) Named verifiable completion evidence; (d) Legal stop points & human-only boundaries (autonomous items finish cleanly without mislabeling the whole goal complete); (e) Unique index absolute path, plan/state pointers, and exact authorization phase (`preparation_incomplete` / `ready_for_implementation` / `implementation_authorized`).
   - **Restoration instruction**: Instruct the next session to read and follow `durable-goal`, load complete requirements, plan, and state before module-specific sources, and never rely on the handoff summary alone.
   - **Reusable state & remaining queue**: Point to verified completed work, prioritized remaining items, active `FAILED`/`UNKNOWN`/`MISSING` records, and next concrete action.
   - **Default multi-agent permission** (unless the user disabled subagents for this turn): State that the agent may spawn multiple parallel agents along clear, non-overlapping file/responsibility boundaries when warranted, with the lead/coordinator owning integration, conflict resolution, verification, and cleanup (no forced splitting for simple work).

If no remaining work exists, state that plainly rather than fabricating a handoff.
