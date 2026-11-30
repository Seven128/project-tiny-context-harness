# Interaction patterns by problem

Select patterns by condition and tradeoff rather than stacking components. Do not re-select already adopted patterns unless authorized.

## 1. Containers & context

- **Bottom sheet / Side panel**: Use when the task ties closely to current content and needs background reference; clarify modal vs. non-modal blocking, dismissal, drag, and background scroll. Move long reading or multi-step work to a dedicated **detail page** (preserving back position and object identity).
- **Navigation drawer**: Only when primary destinations can accept lower discoverability; never conflate navigation drawer ownership with detail panels.
- **Dialog / Action menu**: Reserve for focused immediate decisions on the current object; avoid chained overlays.
- **Popover / Tooltip / Inline disclosure**: Tooltips hold brief non-interactive hints only; interactive or rich anchored content uses a popover; inline disclosure avoids overlap but shifts layout.

## 2. Information, controls, and layout reflow

- **Progressive & just-in-time disclosure**: Show primary decisions and frequent controls by default; reveal caveats, limits, or advanced options right where the user engages a sensitive control (never hide decision-critical facts, and never blanket the default view in fine-print warnings).
- **Tabs / Accordion / Segmented control**: Tabs switch sibling views (avoid when users must compare values across tabs); accordions allow multiple open groups; segmented controls toggle compact mutually exclusive states/views.
- **Switch vs. Checkbox**: `Switch` is strictly for **immediate-effect** toggles; `Checkbox` is for multi-selection or settings applied only upon explicit `Save`/`Submit`.
- **Button hierarchy & Split button**: Keep primary/secondary/quiet tiers distinct; fold secondary variants of the same primary action into a split button instead of lining up competing equal-weight buttons.
- **Step indicator & Breadcrumb**: Use steps only for true sequential dependencies; use breadcrumbs only for genuine multi-level hierarchies.
- **Cards vs. List rows / Tables vs. Small multiples**: Cards spotlight distinct media/entity objects (avoid single-metric mini-cards and nested cards); list rows optimize fast scanning; tables align exact value comparisons; small multiples align trends on shared axes.
- **Search / Faceted filter / Sort**: Keep filter chips, match counts, and clear actions synchronized; never conflate "no matches" with "load error".
- **Narrow-container reflow**: Preserve object-distinguishing text and trailing primary actions first, wrapping secondary metadata; use middle truncation when head and tail both distinguish items, and hide dangling separators when optional fields are absent.

## 3. States, feedback, and direct manipulation

- **Task closure**: On create/upload/save/submit completion, land on or highlight the new object with the logical next action beside it.
- **Weight-matched feedback**: Frequent lightweight actions show crisp **inline feedback** in place (e.g., `Copied ✓` then revert)—avoid silent clicks (provokes double-submit) and modal "Success!" popups (interrupts flow). Critical failures require persistent actionable recovery, not a fleeting toast.
- **Cost-tiered slip recovery**: Reversible actions → apply immediately + **Undo toast**; irreversible/high-impact actions → blocking confirmation naming the exact consequence.
- **Wait & error states**: Match skeleton shapes to real layouts; never fabricate fake percentages; mark stale cached fallback clearly; keep `empty`, `partial`, `error`, and `unavailable` distinct with actionable recovery; validate inputs inline without turning red on the very first keystroke.
- **Direct manipulation & touch occlusion**: Show press/drag response immediately on touch-down; keep reversible preview distinct from explicit commit; keep live readouts clear of the user's finger while preserving comfortable hit areas (≥44px for key touch targets) without stealing scroll or system back gestures.

## 4. Motion semantics & AI UI patterns (on demand)

- **Motion relations**: Same identity → shared element; trigger-to-surface → origin-aware container transform; sibling/hierarchy navigation → directional shared axis; unrelated swap → fade through; direct drag → 1:1 tracking then velocity-respecting spring/snap settle; exit → brisker than enter.
- **AI/agent interfaces** (use only when designing chat/agent flows):
  - *Cold start & scope*: `Prompt Composer`, `Slash Command`, `Suggested Prompts`, and removable `Context Chips` showing transparently what the AI read.
  - *Process transparency*: `Streaming Text`, collapsible `Thinking Disclosure`, and `Tool Call Steps` that never push the final answer out of view.
  - *Verification & control*: `Citation Pill` linked to real sources, `Diff View` for before/after edits, and `Approval Gate` reserved strictly for external or high-impact side effects.
