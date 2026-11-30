---
name: solution-research
description: Research and compare technical, data, or service options around product goals, mature reuse, observed evidence, and full lifecycle cost. Use for option evaluation, cost-efficiency tradeoffs, and reassessing existing choices.
---

# Solution research

Read current requirements, existing selections, and their rationale first so product goals, constraints, key metrics, and authorization boundaries are clear. Project Context and user requirements supply the actual targets and weights.

**Project-local adapter (`local/`)**: If `local/` exists in this skill directory (e.g., `local/adapter.md` or `local/*.md`), read it for project-specific budget baselines, evaluation criteria, and overrides. Keep project customizations inside `local/` rather than editing upstream files so `ty-context skill update` preserves them untouched.

## 1. Validate the problem before proposing solutions

1. **Challenge the framing**: Do not assume the stated problem definition is right. Identify the underlying user need and check whether a symptom is being mistaken for a root cause or a mechanism for a goal. Call out a better problem to solve with evidence.
2. **Reason from first principles**: Work backward from the required user outcome to necessary conditions, verifying root causes and how local changes affect the whole system. Actual edits still require task authorization.
3. **Clarify before designing options**: Ask about unclear goals, preferences, priorities, budgets, or conflicts with existing Context before finalizing options. Reuse already confirmed answers; do not guess user constraints or present assumptions as requirements. While awaiting replies, continue independent fact-gathering.

Once clarified, present **3 genuinely distinct options** on the same baseline—stating whether each satisfies confirmed goals and cost bounds, its applicability boundary, and key tradeoffs (never invent fake options to hit a count).

## 2. Investigate and stress-test options

1. **Trace historical provenance**: For existing code or architecture, inspect Git history, key PRs, and live consumers to separate intentional constraints from obsolete baggage. Research findings do not by themselves authorize deletion.
2. **Search across domains**: Look for proven patterns in adjacent domains, checking transferable mechanisms against domain differences, constraints, and total cost.
3. **Trace 2nd- and 3rd-order effects**: Evaluate downstream impacts on other modules, user behavior, operational complexity, and long-term maintenance—separating observed facts from inference.
4. **Actively seek counter-evidence**: Assume your leading option is wrong. Argue from the strongest opponent's view to uncover counterexamples, edge cases, and better alternatives.
5. **Verify inherent failure modes**: Identify conditions under which each candidate degrades even when working as designed; separate input limits, inherent tradeoffs, and rule-amplified losses using representative evidence on one comparable metric.

## 3. Five selection principles & full cost

1. **Reuse first**: Evaluate mature capabilities, existing data, tools, and pipelines before custom builds.
2. **Compare after fair optimization**: Optimize each option reasonably under identical goals, scenarios, and measurement conditions—counting the optimization cost itself while preserving natural architectural differences.
3. **Evidence over speculation**: Reuse valid measurements or mature production evidence; distinguish `measured`, `estimated`, and `unknown`. Run the smallest necessary check or bounded trial to resolve decision-changing gaps, then stop.
4. **Evaluate at real production scale**: Model realistic usage frequency, scale, and end-to-end chains (e.g., render/request pipelines). For full 5-dimension cost accounting (compliance/licensing, delivery, cloud resources, client/server performance, ongoing maintenance & exit cost), read [full cost framework](references/full-cost-framework.md).
5. **Stage upgrades**: Choose the highest cost-efficiency option that satisfies current goals, and record concrete reassessment triggers for stepping up later.

## 4. Report and archive

- Lead with the recommendation and decisive tradeoffs, comparing all 3 options on first-order dimensions (**outcome quality**, **total cost vs. baseline**, **efficiency/delivery speed**) with numbers or ranges where supported and explicit `measured` / `estimated` / `unknown` tags.
- Keep detailed derivations and evidence in task notes; surface only what affects the decision unless the user asks to expand.
- If critical goal or cost ambiguities remain, present interim findings and ask targeted questions before locking a recommendation.
- When authorized to update documentation, write settled choices, rationale, and reassessment conditions into the owning Context and link detailed evidence outside Context.
