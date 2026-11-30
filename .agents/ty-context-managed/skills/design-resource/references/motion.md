# Interaction and expressive motion

Select motion from the relationship an action must communicate—feedback, spatial continuity, state explanation, or expressive feel. Motion is optional; never add animation where a crisp state change communicates better.

## 1. Purpose, choreography, and feel

- **Identify the relation first**: Determine what the user just did, how the before/after states relate (same object, container expansion, hierarchy shift, or unrelated swap), and what the eye must track.
- **Unified motion language**: Routine utility feedback and expressive brand moments may differ in intensity, but must belong to one coherent language. Under an adopted system, match existing curves and rhythms rather than importing arbitrary external timings.
- **Multi-element choreography**: Give primary objects the clearest trajectory while keeping supporting elements subtle or still; preserve synchronized motion only when synchronization itself carries comparison meaning.

## 2. Live execution semantics

- **Origin-aware & asymmetric exit**: Expand overlays, popovers, and panels from their trigger and collapse back toward it; make exits slightly quicker and crisper than entrances so dismissal never feels sluggish.
- **Immediate touch-down & 1:1 direct manipulation**: Respond on press-in; track drag directly with zero smoothing lag; separate live preview from business commit; hand release velocity smoothly into bounded spring/snap settling without rubber-banding into invalid domain states.
- **Live retargeting & interruption**: Allow reversing or re-grabbing moving sheets, drawers, or scrubbers mid-flight. Capture the live visual presentation before cancelling or replacing an animation so there is no visual jump, and revoke input/business authority immediately on exit while letting the visual exit finish cleanly.
- **Never block usability**: Never queue long lists item-by-item or force users to wait for decorative animations before acting; cancel superseded timers/listeners on unmount.

## 3. Prototype vs. target-runtime boundaries

- **Prototype tooling**: Use native CSS transitions/animations or WAAPI for simple states, a lightweight physics library (e.g., MIT Motion) when springs/layout/interruptible choreography need it in Web prototypes, and SVG/Canvas/WebGL only where data or visual craft truly warrants it.
- **Porting to production**: A prototype's library does not dictate production dependencies. Translate the adopted interaction semantics and curves to the target platform's native primitives, preferring local `transform`/`opacity` updates, releasing GPU/canvas resources on leave, and honoring system `prefers-reduced-motion` (replace large translation/parallax/overshoot with static switches or brief fades rather than merely speeding them up).
- **Interactive verification**: Test normal transitions, rapid re-triggers, mid-flight reversals, cancellations, and post-exit recovery directly in the preview; report what was observed vs. deferred to target-runtime testing.
