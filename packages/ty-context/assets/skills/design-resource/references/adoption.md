# Repo layout, shared component continuity, and adoption

Use existing Context owners and `project_context/context.toml`. Adoption updates implementation requirements strictly within its confirmed scope—it is not a separate registry, approval state machine, or task tracker.

## 1. Authority states and scoped adoption

- **Candidate** = isolated exploration. **Preferred direction** = guidance for further iteration. **Adopted resource** = active requirement within its declared scope. Recency, generation success, or an attractive preview never auto-adopts.
- Apply adoption only under clear user authorization (do not re-ask for already approved adoption). Keep one active basis per scope; partial adoption replaces only its scope and preserves remaining valid references.
- Reconcile authority conflicts during authorized adoption: visuals never silently override business, accessibility, or platform constraints, and stale rules never silently negate an authorized design change. Report unresolved conflicts rather than fabricating agreement.

## 2. Repo-native resource layout (optional default)

Reuse an existing project layout when present; otherwise organize editable sources outside `project_context/**`:

```text
project_context/areas/<area>/<owner>.md
docs/design-resources/<surface>/
  DESIGN.md                  # Visual system baseline (color, type, spacing, radius, elevation, motion)
  ADOPTED.md                 # Maps current adopted resources to scopes and shared dependencies
  prototype/                 # Current editable interactive source & required assets
  candidates/<task>/         # Isolated exploration workspaces (not active requirements)
```

Keep downloads, temp exports, and raw capture screenshots in ignored output paths; keep only the needed editable source and runtime assets in Git (using LFS for large media where configured). Do not fabricate empty directories or redundant screenshot/video suites when the interactive prototype already covers both review and engineering handover. Place project-specific surface paths, shared component tables, and preview-tool conventions inside this skill's reserved `local/` directory (e.g., `local/adapter.md`) so `ty-context skill update` preserves them untouched.

## 3. Shared component continuity

Identify shared product/interaction components during design, recording ownership in existing owners rather than a parallel global catalog:

- **Start from real product components**: Inspect live code components, public props/events, theme tokens, and real consumers before designing. Reuse established semantics rather than inventing a second prototype component library (while never letting outdated code restrict authorized new design).
- **Adapt only across real runtime boundaries**: In a compatible runtime, import existing components/helpers directly with mock display data (no real writes). Across incompatible runtimes (e.g., browser prototype for native mobile/mini-program), keep presentation adaptation in one shared prototype module linked to its production code owner and label it explicitly as a design preview.
- **Isolate candidates and retire deliberately**: Candidate folders reference existing shared components without mutating them; put experimental variants beside the candidate. On selection, promote the chosen source and shared component dependencies into the active design entry; production code changes follow implementation authorization. Before deleting rejected candidates or replaced components, check all live consumers.

## 4. Controlling-source declaration and validator bounds

Declare a repo-relative local UTF-8 entry once on its owning Context (other owners link that owner):

```markdown
<!-- ty-context-controlling-source domain="design" path="docs/design-resources/web/ADOPTED.md" -->

Controls result-list composition and assets for desktop, light theme, populated state.
Business/state meaning stays with this owner; shared visual rules stay with the shared design owner.
```

- `ty-context validate-context` checks local UTF-8 existence, canonical NFC/case identity, path safety, and duplicate declarations of the same target. It does **not** recursively check linked assets/media/prototypes, verify remote URLs, infer natural-language scope overlaps, or prove visual viewing, user approval, or runtime fidelity.
- Never alter adopted requirements merely to make current code pass a comparison.
