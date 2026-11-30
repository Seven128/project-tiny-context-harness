# Scoped Design Resources

Tiny Context keeps editable design resources outside `project_context/**` (optional default: `docs/design-resources/<surface>/`) while recording only durable adopted references, scope, decisions, and authority boundaries inside the owning Context file.

## Repo-Native Design Resource Boundaries

- **Editable local sources**: Maintain `DESIGN.md` (visual system baseline), `ADOPTED.md` (scope mapping), `prototype/` (openable interactive source & assets), and isolated `candidates/<task>/` directly in the repository.
- **Candidate ≠ Preferred direction ≠ Adopted requirement**: Adoption is explicit and scoped; partial adoption replaces only its scope and preserves remaining valid references.
- **Shared component continuity**: Start from live product components, adapt only across real runtime boundaries, isolate candidate variants, and verify live consumers before retiring replaced resources.
- **Ordinary fixes**: Implementing or repairing an already adopted UI follows the owning Context directly—no design generator or new adoption cycle is required.

### Declaring an Adopted Entry in Context

```markdown
<!-- ty-context-controlling-source domain="design" path="docs/design-resources/web/ADOPTED.md" -->

Controls result-list composition and assets for desktop, light theme, and populated results.
Business and state meaning remain with this owner; shared visual rules belong to the shared design owner.
```

`ty-context validate-context` checks local UTF-8 file existence, canonical NFC/case identity, path safety, and duplicate declarations of the same target. It does not recursively check linked media/prototypes, remote URLs, semantic scope overlaps, or visual/runtime fidelity.

## Companion Design Workflow Skill

Bundled workflow skills (`ty-context skill`) were decoupled from `project-tiny-context-harness` in `0.14.0`. For structured UI/UX reasoning, interactive prototypes, delta revisions, and optional Stitch import across projects, pair Tiny Context with the standalone global plugin **`project-workflow-skills`** (specifically its `design-resource` skill) and place project-specific surface paths, shared component tables, and tool conventions in `.agents/workflow/design-resource.md`.
