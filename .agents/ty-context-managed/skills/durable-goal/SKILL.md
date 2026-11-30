---
name: durable-goal
description: Establish or resume durable task preparation—saving complete requirements, a stable index, one actionable plan, and necessary Context—then stop before implementation until the user explicitly authorizes execution. Existing plans change only under explicit user modification authorization.
---

# Durable goal preparation

Prepare a real task so future sessions can recover accurately without losing requirements, constraints, or scope. For software/system/data implementation tasks, read [technical implementation constraints](references/technical-implementation.md) to ground architectural choices, module boundaries, and completion evidence directly into the plan and technical Context. Non-technical tasks skip software architecture ceremony.

**Project-local adapter (`local/`)**: If `local/` exists in this skill directory (e.g., `local/adapter.md` or `local/*.md`), read it for project-specific task directories, naming rules, and overrides. Keep project customizations inside `local/` rather than editing upstream files so `ty-context skill update` preserves them untouched.

Invoking this skill prepares or resumes the task and **stops at the pre-implementation boundary**. Discussing, authoring, or reviewing skills does not launch task preparation. Ask first if no concrete task was provided.

## 1. Deliverable and hard stop point

Deliver: (1) complete preserved requirements and a reliable source index, (2) one actionable plan (or audit of an existing plan without unauthorized edits), and (3) necessary durable Context updates for settled decisions.

- **Resolve known decisions upfront**: For new or explicitly authorized plan revisions, ground technical choices, module responsibilities, interfaces, data/state ownership, recovery, and acceptance criteria against user wording, adopted resources, and real code.
- **Genuine product ambiguity protocol**: When existing material cannot decide a point and different answers change user outcomes, eligibility, or state semantics, ask the user. Do not implement that point or its dependents before receiving an answer—skip them, continue independent work, and record the question, known facts, affected scope, pending status, and resume condition in the task state/handoff. Do not ask for extra confirmation on already clear requirements or routine engineering details.
- **Bounded preparation only**: Reading, code/consumer inspection, targeted research, and bounded technical validation (with a specific question and stop condition) are allowed. Do not turn preparation into full implementation, refactoring, batch production runs, or deployment.
- **Stop after preparation**: Verify coverage against original user requirements, save and read back all preparation files, report prepared artifacts and real unknowns, then **stop and wait for explicit user authorization to implement**. Prior vague "finish it" wording, an active status, or lack of blockers never substitutes for an explicit implementation start.

## 2. Stable task index and information preservation

1. Locate any existing index, plan, or state for this task and resume it—never create a parallel tracking set after compaction.
2. Use the project's established task directory (e.g., `.agents/work-items/<task>/INDEX.md` or `.codex/work-items/<task>/INDEX.md`); never store durable task records in temporary folders, cleanable caches, or skill install paths. Use resolved absolute paths in recovery pointers.
3. Keep the index as compact navigation pointing to actual preserved details (merge short items; never create empty boilerplate files):
   - **Complete current requirements**: Deliverables, exact numbers, units, wording, versions, compatibility bounds, exceptions, preferences, authorization scope, and acceptance criteria. Remove an obligation only when explicitly revoked by the user.
   - **Authoritative inputs & sources**: Applicable engineering rules (`AGENTS.md`, owning Context, skills), code & real consumers, adopted designs/data, external docs, and required environment/tools—distinguishing user requirements, confirmed facts, plan choices, and unverified assumptions.
   - **Unique plan & Context pointers**: Link the single current plan and owning Context files (never duplicate the same rules across index, plan, and Context).
   - **Current state & handoff**: Workspace/branch bounds, current phase (`preparing` / `ready_for_implementation` / `implementing`), module outcomes, remaining work, blockers, and one concrete next action.
   - **Verification & evidence**: Artifact-to-requirement mapping, actual inputs/versions/results, and honest `FAILED` / `UNKNOWN` / `MISSING` states.
   - **Resumable operations**: Queryable IDs and known external effects for non-idempotent or long-running operations. Never store plaintext secrets.

Save critical chat-only or ephemeral facts verbatim before indexing, and read back saved files to verify recoverability.

## 3. Plan-modification authorization boundary

**An existing plan changes only when the user explicitly requests or approves modifying it.** Calling this skill, continuing execution, discovering bugs, gathering new evidence, or receiving changed requirements does not automatically authorize rewriting an approved plan. Do not bypass this by creating a renamed or parallel plan.

- Scoped revision authorization (e.g., "revise the plan based on this audit") covers that revision only—it is not standing permission for future rewrites.
- When a plan change is needed, record the issue, evidence, proposed delta, and impact in task state/review notes and ask the user explicitly. Keep the approved plan unchanged until approved, and do not bypass it by editing code or Context first.
- Subsequent implementation covers only approved plan scope and referenced requirements; local implementation mechanics inside scope remain the implementer's choice. If part of a plan can no longer be executed safely or correctly, pause that dependent part and continue independent approved work.

## 4. Separation of responsibilities

| Surface | Owns | Updated when |
| --- | --- | --- |
| **Owning Context** (`project_context/**`) | Durable product/tech decisions, boundaries, rationale, reassessment conditions | Durable facts change (subject to plan authorization if altering settled plan direction) |
| **Unique Plan** | Approach, module boundaries, dependencies, key risks, required completion evidence | Created once; revised only under explicit user modification authorization |
| **Short State / Handoff** | Current phase, completed module outcomes, unfinished work, blockers, next action | Real progress, blockage, or session pause/resume |
| **Evidence Record** | Observed inputs, versions, command/runtime outputs, failures, valid scope | New valid checks run or prior evidence is invalidated |

Plans specify *what evidence is required* without collecting run logs or growing endless "next step" appends. Revise in place within authorized scope (marking superseded choices clearly) rather than appending conflicting tail paragraphs.

## 5. Recovery and closure honesty

On resume, read the index, **complete current requirements, unique plan, and current state**, then load only inputs needed for the active module. Distinguish `preparation_incomplete`, `preparation_complete_awaiting_implementation`, and `implementation_authorized`. Preparation completion, partial passes, or budget exhaustion never equal full task completion—report honest status, index path, and open gaps.
