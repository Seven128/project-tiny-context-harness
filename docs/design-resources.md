# Scoped Design Resources & Optional `design-resource` Skill

Tiny Context keeps editable design resources outside `project_context/**` (optional default: `docs/design-resources/<surface>/`) while recording only durable adopted references, scope, decisions, and authority boundaries inside the owning Context file.

## Repo-Native Design Resource Workflow

- **Editable local sources**: Maintain `DESIGN.md` (visual system baseline), `ADOPTED.md` (scope mapping), `prototype/` (openable interactive source & assets), and isolated `candidates/<task>/` directly in the repository.
- **Interactive review & delta discipline**: Deliver an openable interactive prototype when reviewing changes with users (browser prototypes include a lightweight, default-off review annotation overlay). On revisions, change only what the requirement demands, revert unintended drift, and attach a compact delta summary for downstream engineering.
- **Shared component continuity**: Start from live product components, adapt only across real runtime boundaries, isolate candidate variants, and verify live consumers before retiring replaced resources.
- **Ordinary fixes**: Implementing or repairing an already adopted UI follows the owning Context directly—no design skill invocation or re-adoption cycle is required.

### Declaring an Adopted Entry in Context

```markdown
<!-- ty-context-controlling-source domain="design" path="docs/design-resources/web/ADOPTED.md" -->

Controls result-list composition and assets for desktop, light theme, and populated results.
Business and state meaning remain with this owner; shared visual rules belong to the shared design owner.
```

`ty-context validate-context` checks local UTF-8 file existence, canonical NFC/case identity, path safety, and duplicate declarations of the same target. It does not recursively check linked media/prototypes, remote URLs, semantic scope overlaps, or visual/runtime fidelity.

## Optional `design-resource` Skill (Progressive L2/L3)

The packaged Skill under `assets/skills/design-resource/` splits routing from specialized references so agents load only what the active task needs:

- `SKILL.md` (L2): routing table, active design voice, delta discipline, and interactive review invariants
- `references/design-reasoning.md` (L3): goal-driven conditional branching (conceptual models, comparison, closure/undo, continuity, color reasoning)
- `references/design-method.md` (L3): information design, UI copy, style exploration visuals (e.g. Web GPT), two-pass walkthrough, and 4-step visual fix loop
- `references/visual-language.md` (L3): skeleton/skin anchors, `Cramped / No focus / Muddy / Stiff` symptom reverse-lookup table, UI color architectures, and optical craft
- `references/patterns.md` (L3): containers, controls (`Switch vs Checkbox`, `Split Button`), feedback, narrow-container reflow, and on-demand AI UI patterns
- `references/motion.md` (L3): purpose-first motion, origin-aware/exit semantics, direct manipulation, live retargeting, and target-runtime porting
- `references/adoption.md` (L3): authority states, repo layout, shared component continuity, and `ty-context-controlling-source`
- `references/stitch.md` (L3): **optional** Stitch adapter used only when explicitly importing historical Stitch sources or when the user asks for Stitch (`agents/openai.yaml` carries an optional Stitch MCP hint)

### Installing, Customizing (`local/`), or Composing

```sh
npx --no-install ty-context skill install design-resource
# Or specify a host skill folder explicitly (e.g. Antigravity):
npx --no-install ty-context skill install design-resource --target .agents/skills
# Later, refresh upstream files while keeping design-resource/local/** untouched:
npx --no-install ty-context skill update design-resource --target .agents/skills
```

- `init`, `sync`, and `upgrade` never auto-install or overwrite project Skills.
- Place project-specific surface paths, shared component tables, preview-tool conventions, and overrides under `design-resource/local/` (e.g., `local/adapter.md`). Both `ty-context skill update` and `skill install --overwrite` strictly preserve `local/**` untouched while refreshing upstream files.
- You may also keep a separate project-specific wrapper Skill that reads `node_modules/project-tiny-context-harness/assets/skills/design-resource/SKILL.md` and adds platform-specific rules (resolve relative references from that file's directory; instruction composition does not auto-load `agents/openai.yaml`).
