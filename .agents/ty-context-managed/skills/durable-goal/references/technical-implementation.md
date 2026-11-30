# Technical implementation constraints for durable plans

Read this reference only for software, system, or data-pipeline implementation tasks. Ground constraints in actual project rules, technical Context, code, and real consumers—never generalize one project's stack, filenames, or thresholds into universal mandates.

Remember: during `durable-goal`, these rules shape the **plan and technical Context**; they do not authorize starting implementation early or modifying an existing plan without explicit user approval.

## 1. Make the plan actionable without over-specifying code

Write new or authorized revised plans deeply enough that a fresh implementer can execute directly without re-deciding architecture, while keeping local algorithms, code layout, and tooling choices with the implementer:

1. **Scope & system boundaries**: Target outcomes, supported platforms/compatibility, live code reality vs. gaps, affected responsibilities, and explicit non-goals. Separate requirements, proposed direction, confirmed choices, and current code.
2. **Architecture & data/state ownership**: Primary runtimes, data/control flow, single owners of shared state and lifecycles, dependency direction, and key interface semantics from input to real downstream effect.
3. **Module delivery boundaries**: Group modules by coherent responsibilities that must evolve together. Express each module concisely (`Responsibility → Inputs/Outputs & Real Consumers → Dependencies & Risks → Completion Evidence`), including failure/recovery and consumer migration—not merely new helpers. Note independently executable modules.
4. **Reuse & variation points**: Identify existing code, platform capabilities, and mature alternatives to reuse; separate shared rules from declarative data/config and narrow adapters for genuine behavioral differences. Specify migration/retirement paths when replacing legacy code so two truths do not coexist.
5. **Key risks & verification strategy**: Name architecture-invalidating uncertainties and bounded small-path probes (question + input + stop condition) to settle them early. Define required evidence across correctness, recovery, compatibility, performance/cost, and target runtime without pre-scripting every command or test count.

Update settled cross-module technical decisions in the existing technical Context owner and reference them from the plan rather than duplicating prose.

### Existing-UI / cross-end overhaul delta table

When revising existing UI screens or coordinating cross-end changes, include one compact delta table in the plan (skip for single-point fixes or pure backend tasks):

`| Change (+/-/~/->) | Current Behavior | Target Behavior | Source/Component Owner | Trigger, Interaction & State | API / Data Fields |`

Follow the table with an explicit **Unchanged / Preserve-as-is Scope** list so implementers and parallel subagents align diffs cleanly.

## 2. Embed engineering invariants into affected boundaries

Apply only invariants relevant to the task—never paste checklists as decoration:

- **Preserve product meaning**: Protect identity, units, time/space coverage, validity, missing/partial data, and failure semantics; never turn unknown into zero or weaken requirements to match current limits.
- **Single owner & real consumers**: Assign shared rules, state machines, and recovery to one owner; avoid circular imports, speculative frameworks, or helper extraction that leaves callers duplicating policy.
- **Shared rules → batch → exceptions**: For repeated objects, assets, or checks, validate one representative path to settle unknown mechanics, then switch to declarative batch execution and an exception queue rather than copying code or scripts per item.
- **Design recovery with the happy path**: Cover invalid/missing inputs, partial failure, cancellation, stale/out-of-order responses, bounded idempotent retries, and resource cleanup where effects require them.
- **Guard trust & compatibility**: Validate untrusted inputs, auth, and ownership at actual execution boundaries (type casts are not runtime validation). Version persisted/published contracts safely without stranding old clients or corrupting data.
- **Bound performance & operational cost**: Account for realistic data volume, complexity, concurrency, cache lifetime, memory/bundle size, and external charges on affected hot paths using measured budgets, not invented numbers.
- **Verify real outcomes**: Derive checks from requirements and risk at real consumers; distinguish product defects from brittle test fixtures; static structure or mock passes never substitute for required target-runtime evidence.

## 3. Execution and change discipline handed to implementers

- Start each module by verifying current code, consumers, and governing constraints; reuse unchanged conclusions.
- Advance module by module in dependency order with early integration. Route local defects to the owning module; stop dependent work and propose a concrete plan revision only when evidence invalidates the approved approach or introduces material safety/data risk.
- At module and task close, verify all promised obligations—including affected untouched files—and report unavailable runtime/device/review evidence honestly as unverified.
