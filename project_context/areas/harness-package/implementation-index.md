# Code entrypoints

- packages/ty-context/src/commands: CLI parsing and explicit retired-command diagnostics.
- src/lib/context-catalog: manifest/discovery/default-path owner; context-markdown: supported links and declarations.
- src/lib/context-create, context-register, context-move, context-mutation: safe maintenance and recoverable journals.
- src/lib/schema-guard.ts, config.ts, init.ts, sync-engine.ts: installation boundaries.
- src/lib/maintenance-lock.ts and maintenance-write.ts: reused operation exclusion and CAS file publication.
- src/lib/retirement-*.ts: bounded schema-4 to schema-5 migration, separate from daily operation.
- src/lib/context-export.ts and source-pack-*.ts: temporary exports and redaction.
- src/lib/package-source.ts: canonical/package parity; tools/build_package.mjs: clean build.
- .agents/ty-context-managed/skills/design-resource: optional resource methods, Stitch MCP operation reference, dependency metadata and adoption reference; installation ownership is in contracts/package-managed-surfaces.md and development obligations in contracts/workflow-contract.md within this Context area.
- PROJECT_SPEC.md and docs/DESIGN_PRINCIPLES.md: concise product specification, enduring design principles, trade-offs, retired-mechanism lessons and spec restraint policy.

Paths beginning src/ are relative to packages/ty-context. Follow actual exports and tests rather than preserving a copied function inventory.
