# Design method, copy, style exploration, and verification

Apply only the sections needed for the active decision; reuse settled choices for local edits.

## 1. Problem → Strategy → Pattern narrowing

1. **Locate the real obstacle**: Identify where comprehension, comparison, control, or visual balance breaks (e.g., cross-screen memory, missing closure, visual competition)—never assume "looks messy" means "too much content".
2. **Choose a relationship strategy** before naming components (e.g., make comparison baselines co-visible, tier slip recovery with undo, align by optical outline).
3. **Select concrete craft**: Pull matching patterns ([patterns.md](patterns.md)), visual/color treatment ([visual-language.md](visual-language.md)), or motion ([motion.md](motion.md)).

## 2. Information design & UI copy

Determine *who* needs to understand, compare, decide, or feel *what* in this exact slice (reading, comparing, repeating actions, or browsing—never apply one industry stereotype to an entire app).

1. **Essential facts**: Keep every object, state, action, unit, coverage bound, safety note, and freshness marker whose removal would cause misjudgment.
2. **Grouping**: Group by the user's question and object relationship using familiar terms and consistent comparison units.
3. **Hierarchy**: Order groups by reading flow, place decision-critical conditions next to their facts, and verify whether collapsed items remain discoverable when needed.
4. **Presentation & real-data stress check**: Match tables to exact value comparison, shared-scale graphics to trends, and inline disclosure to occasional detail; test with real long strings, counts, and missing values.

**UI copy discipline**:
- Fixed headings, labels, actions, and helper text must trace to product meaning or explicit user requirements—strip decorative filler, developer CYA disclaimers, and prototype review notes from the product frame.
- Use everyday language, lead with what the user can do before constraints, keep one stable name per action, and distinguish `empty`, `loading failed`, `partial result`, and `stale cached fallback` with actionable recovery.
- **Single mention per reading level**: Read heading, badge, timestamp, legend, and body together; keep the most concrete statement once (preserving units, scope, and safety facts) and defer non-essential hints to just-in-time disclosure.

## 3. Explicit style exploration with generated visuals

When the user explicitly requests visual style exploration (for a control, component, or page):

1. State in one sentence the exact target object, covered interaction step, fixed surroundings, and open variables.
2. Generate visuals (e.g., via authenticated ChatGPT web) showing **identical content, background, viewport, and key before/after states** side by side so directions differ unmistakably inside the target object rather than in background wallpaper or trivial color tweaks.
3. For motion ambiguity, generate a 3-frame storyboard (start, midpoint, settled state) to clarify what moves and what anchors the eye, then validate feel by dragging/reversing in the interactive prototype.
4. Cover scheme names and surroundings when judging results; regenerate if options look indistinguishable. Keep exploration images as temporary candidates—adopted requirements remain anchored to the interactive prototype.

Prompt template:
> Based on the attached [target object], explore only [open design dimensions]. Keep content, surrounding context, and viewport identical across directions, showing [key before/after or transition states] side by side so [the specific comparison/feel] is immediately clear.

## 4. Two-pass walkthrough & 4-step visual fix loop

Split verification into two explicit responsibilities—**never let a "complete-looking" prototype lower your verification bar**:

- **Rule-verifiable checks**: Filters, form validation (empty / invalid / valid), narrow breakpoints, empty/error/partial data states—verify against explicit multi-state criteria.
- **Eye-judged craft**: Breathing room, optical weight across mixed icons/logos, color cleanliness on real backgrounds, reading rhythm, and sheet/transition feel—inspect the real render and surface subjective aesthetic calls clearly for user sign-off.

**Interactive prototype two-pass walkthrough**:
1. **Pass 1 (Happy path)**: Run core tasks end to end; verify smooth task closure to the result object + natural next step and immediate weight-matched inline feedback.
2. **Pass 2 (Deliberate slips & edge inputs)**: Intentionally mis-click, delete, submit blank/invalid input, cancel mid-action, toggle sensitive controls, and inject long titles or missing values; verify undo vs. destructive confirmation tiers, just-in-time hints, and narrow-container reflow.

**4-step visual fix loop**: When facing "cheap / cramped / flat / generic" feedback, diagnose in order (`content relevance → hierarchy & grouping → imagery/assets → type/spacing/radii/borders/shadows`). Fix via: `Spot defect → Map to symptom & property (visual-language.md) → Edit shared owner → Re-check at identical content & width`. Prioritize misleading/blocking issues before global skeleton fixes and local polish.
