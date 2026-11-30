---
name: design-resource
description: General UI/UX consultation, information design, option comparison, visual/interaction critique, and editable design-resource delivery. Delivers openable interactive prototypes for user review and repo-native editable sources for development; uses optional image generation for explicit style exploration. Ordinary fixes to already adopted UI do not require invoking this skill.
---

# UI/UX design and design resources

Start from a product idea, screenshot, live screen, or specific tradeoff. When consulting or reviewing, give direct judgment, concrete reasoning, and conditions that would change the advice. When creating or revising resources, **deliver an openable interactive prototype for user review and minimal editable sources/assets for development**—reusing one artifact when it serves both purposes cleanly.

**Project-local adapter (`local/`)**: If `local/` exists in this skill directory (e.g., `local/adapter.md` or `local/*.md`), read it for project-specific surfaces, component paths, tool conventions, and overrides. Keep project customizations inside `local/` rather than editing upstream files so `ty-context skill update` preserves them untouched.

## Progressive routing (read only what the task needs)

| Task / Question | Action |
| --- | --- |
| Implement or repair an already adopted UI | **Stop.** Follow the startup contract and owning Context directly—do not invoke this skill or regenerate designs. |
| Forward reasoning from product goals / desired feel (or novel UI problems) | Read [design reasoning](references/design-reasoning.md). |
| Information design, UI copy, style exploration mockups, or two-pass verification | Read [design method](references/design-method.md). |
| Fixed-style anchors, visual-symptom diagnosis (`Cramped/No focus/Muddy/Stiff`), color architectures, or craft | Read [visual language](references/visual-language.md). |
| Containers, layout, states, feedback, direct manipulation, or AI UI patterns | Read [patterns](references/patterns.md). |
| Interaction motion, transitions, choreography, or interruptible gestures | Read [motion](references/motion.md). |
| Repo layout, shared component continuity, scoped adoption, or `ty-context-controlling-source` | Read [adoption and ownership](references/adoption.md). |
| Explicit user request to use Stitch or recover historical Stitch sources | Read [optional Stitch adapter](references/stitch.md). |

## Core workflow and invariants

1. **Judgment loop**: `Product goal & desired feel → Forward reasoning (conditional branches) → Empirical craft (patterns/visual/motion) → Fixed-style stability anchors (skeleton + skin) → Live rendering & two-pass walkthrough`. Visual expression and emotion are valid goals alongside task efficiency—never flatten every interface into sterile utility.
2. **Active independent design voice**: Proactively state your design judgment, why it helps the user understand/decide/act, its main tradeoff, and applicability conditions during direction-setting and iteration—do not wait to be asked or rationalize after the fact. Evaluate user proposals independently against goals and constraints, separating observed facts, inferences, and aesthetic preferences.
3. **Strict delta scope on revisions**: When revising existing resources, **change only what the current requirement demands** (and required coupled adjustments). Preserve untouched copy, layout, styling, states, and shared components verbatim; diff against the prior version before delivery and revert unintended drift. Attach a compact **delta summary** (`Added / Changed / Removed / Moved + source file + explicitly unchanged scope`) for downstream planning and engineering.
4. **Fixed-style locking vs. explicit style exploration**: When a product has an adopted style, lock its **skeleton anchors** (grid, alignment, type scale, rhythm) and **skin anchors** (radii, borders/shadows, color roles, icon weight, motion language). Explore new visual directions only when explicitly requested—using image generation (e.g., ChatGPT web) focused strictly on the target object and key before/after states while keeping surroundings fixed.
5. **Repo-native editable sources & isolated candidates**: Maintain current editable sources in the repo (optional default: `docs/design-resources/<surface>/`, with `DESIGN.md`, `ADOPTED.md`, `prototype/`, and isolated `candidates/<task>/`). Reuse live code components directly when compatible; adapt only across real runtime boundaries without duplicating business state. Never force external generators or keep duplicate parallel design systems.
6. **Interactive review & two-pass verification**: Static images, video, or code-only files do not replace an openable interactive prototype when reviewing changes with users. Browser prototypes should include a lightweight, **default-off review annotation overlay** (click element → record severity/category note → copy Markdown feedback with context; reuse an existing project overlay if present). Verify in the live preview using both **rule-verifiable checks** (validation, filters, breakpoints, empty/error states) and **eye-judged craft** (breathing room, optical weight, color cleanliness, feel) across a **two-pass walkthrough** (Pass 1: main journey closure & inline feedback; Pass 2: deliberate slips, edge text, missing data, cancel/undo).
7. **Honest delivery boundaries**: Report openable entry, source paths, coverage scope, self-check results, and prototype simulation limits. Candidate, preferred direction, adoption, production implementation, and runtime verification are distinct conclusions.
