---
name: development-execution
description: Execute authorized engineering changes with a proactive verify-and-fix loop, minimal discriminating diagnostics, clear ownership/reuse boundaries, recovery and compatibility discipline, and bounded runtime verification.
---

# Development execution

Delivery is not finished when code compiles. Within user and host authorization, advance implementation through verification proactively without waiting to be nudged—handing back to the human only actions that local tools physically cannot perform or decisions requiring new authorization.

**Project-local adapter (`local/`)**: If `local/` exists in this skill directory (e.g., `local/adapter.md` or `local/*.md`), read it for project-specific runtimes, local services, device/emulator tools, and verification rules. Keep project customizations inside `local/` rather than editing upstream files so `ty-context skill update` preserves them untouched.

## Progressive routing (read references only when relevant)

| Need | Reference |
| --- | --- |
| Contracts, ownership, reuse, recovery, trust/compatibility, performance/cost, or capability selection | [Engineering boundaries](references/engineering-boundaries.md) |
| Target-runtime / UI / motion comparison, controlled inputs, and observation fallback boundaries | [Runtime verification](references/runtime-verification.md) |

## 1. Proactive three-stage delivery loop

1. **Static & build verification**: After a coherent batch of changes, run affected typecheck, lint, asset/token/contract checks, and build commands. **Build success never proves runtime behavior or visual fidelity.**
2. **Local runtime & live observation (default when applicable)**: For UI, routes, APIs, workers, or integration changes, **proactively start or reuse required local services** (databases, caches, local APIs, dev servers, emulators/browser devtools) and verify live responses, rendered pages, and real interactions directly. Fix observed runtime defects in place and re-verify. *"Local service or viewer is not currently running"* is **not** a valid excuse for skipping runtime observation.
3. **Escalate when local simulators are blocked**: When a local preview cannot cover real platform behavior (device hardware, native permissions, real network/OS layering, staging integration), escalate through the project's real-device or staging verification path—leaving only physically human actions (device unlock, physical gestures/cables, external approvals, subjective feel) to the user.

## 2. Minimal discriminating evidence by symptom

When multiple hypotheses imply different fixes, gather the smallest live evidence that separates them:

| Symptom | First discriminating evidence |
| --- | --- |
| Wrong layout, missing control, or style mismatch | Current route + scoped DOM/layout/computed-style read + readable rendered screenshot (check ancestor clipping/stacking only when unclear) |
| Wrong state, event, or navigation | Relevant state fields + real user-action trigger + post-action state/route readback + attributed console error (calling handlers directly does not prove UI wiring) |
| Request failure or stale data | Endpoint-filtered network trace + error state + verified origin/service version (empty filtered log ≠ no request) |
| Output disagrees with source | Build/watch log + actual emitted artifact bytes (compiler summaries do not prove live page execution) |
| Concrete stutter, lag, or memory growth | Controlled profiling on the actual hot path; measure before optimizing |
| Native / canvas / WebView layering mismatch | Separate node-style facts from real compositor/screenshot facts; never extrapolate one renderer's pixels to another |

Diagnose the first failed boundary (input vs. execution vs. readback) before changing product logic or blindly queuing retries on a broken channel.

## 3. Delivery, findings, and batch discipline

- **Stabilize boundaries, then deliver modules**: Validate uncertain architecture through one small real path across intended data, state, and runtime owners. Deliver modules in dependency order—including normal behavior, failure/recovery, and affected consumer migration—rather than designing every detail upfront or deferring all integration to the end.
- **Control findings and direction changes**: Keep routine defects with the owning module. Interrupt dependent work only when a finding invalidates current/dependent work, introduces material security/data risk, or requires replanning; queue unrelated issues. Add safeguards only for supported failure modes or concrete material risks.
- **Batch work (shared rules → batch → exceptions)**: For repeated data, assets, or checks, separate shared rules, data variations, and genuinely distinct mechanisms first. Settle unknown mechanics on one representative path, then run declarative batch execution with centralized review and an exception queue—never copy code, scripts, or handoffs per item.
- **Execution hygiene**: Reuse verified sessions, read targeted ranges (following up on truncation), batch independent reads, serialize stateful writes, check prior results before retrying side effects, and start fresh subagents for unrelated tasks.
