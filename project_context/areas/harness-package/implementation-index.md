# Code entrypoints

- packages/ty-context/src/commands: CLI parsing and explicit retired-command diagnostics.
- src/lib/context-catalog: manifest/discovery/default-path/L1-index/path-lookup owner (catalog-index.ts); context-markdown: supported links and declarations.
- src/lib/context-create, context-register, context-move, context-mutation: safe maintenance and recoverable journals.
- src/lib/schema-guard.ts, config.ts, init.ts, sync-engine.ts: installation boundaries.
- src/lib/maintenance-lock.ts and maintenance-write.ts: reused operation exclusion and CAS file publication.
- src/lib/retirement-*.ts: bounded schema-4 to schema-5 migration, separate from daily operation.
- src/lib/context-export.ts and source-pack-*.ts: temporary exports and redaction.
- src/lib/package-source.ts: canonical/package parity; src/lib/skills.ts & commands/skill.ts: opt-in packaged skill listing, safe installation, and `local/`-preserving upstream updates; tools/build_package.mjs: clean build.
- .agents/ty-context-managed/skills/{solution-research,design-resource,durable-goal,handoff,development-execution}: 5 opt-in progressive workflow Skills synced via source-mappings.yaml; installation ownership is in contracts/package-managed-surfaces.md and L0 contract boundaries in contracts/workflow-contract.md within this Context area.
- PROJECT_SPEC.md and docs/DESIGN_PRINCIPLES.md: concise product specification, enduring design principles, trade-offs, retired-mechanism lessons and spec restraint policy.

Paths beginning src/ are relative to packages/ty-context. Follow actual exports and tests rather than preserving a copied function inventory.
