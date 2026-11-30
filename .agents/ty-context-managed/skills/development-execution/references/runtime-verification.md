# Runtime, UI, and motion verification

Read this reference when verifying implemented UI, adopted design resources, data-driven interactions, or motion/animation behavior in a target runtime.

## 1. Efficient evidence hierarchy

Verify appearance, interaction, and motion together at real consumers using the cheapest sufficient evidence:

1. **Code and state first**: Trace the full chain from adopted source/token → shared component → consumer override → rendered output (a declared token or helper does not prove the visible control uses it). Inspect triggers, phase order, commits, interruption/reversal, and cleanup. Batch source-confirmed repairs before launching runtime checks.
2. **Direct runtime values**: Read actual layout geometry, styles, and text values from the runtime in matching units when sizing or content is uncertain—prefer direct reads over eyeballing screenshots.
3. **Actual rendered view & direct interaction**: Compare against adopted references under matching viewport, theme, content, and state, checking composition, clipping, overlap, and real control actions. Use controlled inputs for data-driven UI so expected changes are distinguishable from legitimate invariance, and verify missing/error/late-response/cancel states.
4. **No wasteful capture rituals**: Never record video, extract intermediate frames, or perform frame-by-frame video review merely for design conformance, and do not ask the user to do so. Still images establish only the states captured, not continuity or smoothness.

## 2. Keep motion work local and bounded

- Apply adopted motion curves, live retargeting, and commit/cancel semantics through shared owners and actual consumers.
- Prefer local `transform`/`opacity` transitions, limit layout thrashing and active listeners, cancel superseded animations/timers on exit, and honor system reduced-motion settings without breaking task state.
- Run dedicated profiling only for concrete stutter/delay symptoms or explicit performance acceptance—not on every routine UI edit.

## 3. Honest fallback when runtime observation is unavailable

- Unstarted local services or closed dev tools are **not** unavailable—start or reuse them first per the three-stage loop.
- Only when no efficient observation remains available *after* attempting the applicable runtime path: finish faithful implementation, apply motion/performance constraints, run static/type/build checks, and close with a clear statement of what remained unobserved.
- Do not install ad-hoc capture tools, build custom collectors, or loop endlessly on broken connections just to force visual comparison. Never treat static passes as proof of runtime fidelity or dismiss an already reported visual discrepancy without runtime evidence.
