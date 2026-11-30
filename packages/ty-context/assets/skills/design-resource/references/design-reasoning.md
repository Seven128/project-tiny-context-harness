# Forward design reasoning

Use this conditional branching engine to derive **which relationships to change and in which direction** from product goals and desired feel—then jump to empirical craft references or compose a novel solution when standard patterns fail.

- **Abstract logic** maps `Goal + Condition → Relationship to change → Direction`.
- **Empirical craft** supplies what logic alone cannot deduce: learned platform conventions, human visual/motor optics (optical weight, concentric radii, touch occlusion), and proven tradeoffs/counterexamples.

## 1. Conceptual models & discoverability

- **Unfamiliar domain objects** → Map system objects to concepts users already hold with consistent grouping, naming, and spatial proximity; deviate from conventions only when they clearly harm the task, accounting for relearning cost.
- **Hidden entry vs. unclear outcome mixed together** → Separate *capability*, *pre-action signifier*, and *post-action feedback*; post-click feedback never fixes an undiscoverable trigger.
- **Explaining rules, limits, or caveats** → Use **just-in-time disclosure**: keep the default screen clean and surface short explanations right where a user toggles a sensitive option, hits a limit, or pauses at a decision.

## 2. Reliable comparison & judgment

- **Cross-screen memory burden** → Make compared facts simultaneously visible (aligned table, pinned reference, narrowed scope, or linked views) instead of forcing tab-hopping.
- **Mismatched units, timestamps, or coverage** → Fix comparison semantics and shared baselines first; prettier cards or charts cannot rescue incomparable numbers.
- **Exact reading vs. trend/deviation** → Align exact values in one column with units; show trends with small multiples or shared-axis lines; keep missing values and uncertainty visible rather than disguised as zero.

## 3. Effortless tasks, closure, and safe control

- **Fewer clicks create ambiguity or higher mistake cost** → Optimize total cognitive/recovery burden rather than mechanically cutting clicks; let the UI absorb repetitive translation while keeping real decisions with the user.
- **Action completes (upload, create, save, submit)** → Provide **clear task closure**: land on or highlight the resulting object and offer the most natural next step immediately; drop wizard steps with no decision value.
- **Immediate response** → Match **feedback weight to action weight**: lightweight frequent actions reply instantly in place (e.g., button switches to `Copied ✓` then resets) without interrupting modals; zero feedback provokes double-clicks.
- **Human slips are inevitable** → Tier recovery by **consequence cost**: reversible actions (ordinary delete/archive) apply immediately with an **Undo toast** (constant confirmation dialogs train blind muscle memory); reserve blocking confirmations with explicit consequences for irreversible or high-risk actions.
- **Repeated user errors on the same control** → Separate *slips* (right intent, wrong tap → fix target size, spacing, undo) from *mistakes* (right tap, unexpected outcome → fix conceptual model, naming, and consequence clarity).

## 4. Continuity, focus, and brand identity

- **State & spatial transitions** → Same object → shared element / container transform; sibling or hierarchy move → consistent directional shared axis; unrelated content swap → fade through (never fake continuity). Separate *live input response*, *reversible preview*, and *explicit commit*; let visual exit stay crisp while revoking business authority immediately.
- **High information volume feels cluttered** → Distinguish content necessity, structural organization, and visual prominence. Let alignment, proximity, whitespace, and de-nested containers carry order so chrome recedes—do not delete necessary decision facts merely to look minimal.
- **Screen looks flat** → Separate size, position, whitespace, weight, contrast, or timing; when comparing equal peers, equal-sized tiles plus contrast/state emphasis beat exaggerated hero sizing.
- **Polished yet generic template feel** → Separate **craftsmanship** (builds trust, avoids roughness) from **product identity** (comes from real product objects, authentic imagery/data, and domain-rooted form relationships). Lock **skeleton + skin anchors** for established systems; draw from cross-domain references (editorial, architecture, instruments) when identity is open.

## 5. Color reasoning (before picking swatches)

1. **Judge in context, never isolated swatches** (relativity): fix surface polarity (light/dark/tinted) and content color complexity (text vs. photos/maps/charts) first.
2. **Proportion by protagonist**: when real photos, maps, or dense data lead → keep 80–90% neutral low-saturation surfaces receding; when brand mood or single-CTA conversion leads → low-conflict paired surfaces + high-contrast single CTA accent; high-energy multi-color schemes require strict grids/borders to hold order.
3. **Separate 4 color channels**: *Neutral structure* (canvas/surface/control states/borders/text), *Brand accent*, *Semantic status* (success/warning/danger—prevent red/orange brand clash), and *Data encoding*. Calm systems derive ramps from `Base + Accent + Contrast`.
4. **Mood quadrants (Warm/Cool × Soft/Hard)**: Warm+Soft (approachable/calming), Warm+Hard (energetic/earthy), Cool+Soft (fresh/serene), Cool+Hard (precise/modern); pair cool/soft base with warm/hard accent for controlled focal tension.
5. **Multi-hue harmony & perceptual luminance**: Lock 6–12 category tags onto one tonal plane (e.g., pale fill + deep same-hue ink). Govern legibility by perceptual lightness (OKLCH/APCA), not raw HSL—yellow/cyan are inherently bright; dark mode builds depth via progressively lifted surfaces and 20–30% desaturated accents, never naive inversion. Tint neutrals consistently (1–5% cool or warm—never mix) and hue-shift tints toward yellow/cyan/magenta and shades toward red/green/blue to avoid muddiness.

## 6. Generating novel solutions

When existing patterns fail confirmed goals, recombine *where* info lives, *when* it appears, *how* controls bind to objects, and *how* preview separates from commit. Explicitly balance tensions (clarity vs. calm, personality vs. familiarity, instant feedback vs. slip safety), compare relearning cost against the strongest mature alternative, and test the smallest real slice in the target runtime.
