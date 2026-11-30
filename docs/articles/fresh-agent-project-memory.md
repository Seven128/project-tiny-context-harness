# Fresh Coding-Agent Sessions Need Project Memory, Not More Ceremony

AI coding agents are often strong inside one focused thread. The harder failure mode is the next thread: the code and tests are still there, but the project-specific intent, non-goals, ownership boundaries and confirmed trade-offs that shaped prior decisions are gone.

Tiny Context addresses that narrow problem with two repo-native pieces—durable project memory (`project_context/**`) and one short development contract (`AGENTS.md`)—instead of prescribing an engineering workflow.

## The Minimal Shape

A fresh schema-5 initialization creates only four files:

```text
AGENTS.md
.agent/config.yaml          # or an explicit folder such as .agents
project_context/
  context.toml
  global.md
```

Architecture docs, sparse Areas/workspaces, verification notes and adopted design-resource references are added only when durable facts actually require them.

- **`AGENTS.md`** stays compact (short startup contract + project-local hard boundaries).
- **`project_context/**`** gives each durable fact a clear single owner readable offline without any CLI.
- **Design resources and external workflow skills** stay outside `project_context/**` and outside the default startup path; Context records only adopted pointers and boundaries.

## Why Drop Heavy Stage Ceremony?

Earlier versions of this repository experimented with phase gates, role workflows, task state, exact Fact/Obligation ledgers and proof compilers. In practice, ordinary engineering work paid high authoring and maintenance overhead while structural checks still could not prove undeclared user intent, real runtime behavior or model compliance.

Modern agents already internalize the understand → inspect → implement → test → repair loop. What they actually lose between sessions is **durable project memory**. Dropping mandatory ceremony lets implementation depth and verification scale naturally with task risk.

## What `validate-context` Does—and Does Not Do

`ty-context validate-context` checks structural recoverability only:

- manifest syntax and safe relative paths
- registered and direct-default targets
- Unicode/case-fold canonical identity collisions
- explicitly declared local UTF-8 `ty-context-controlling-source` dependencies

It does not enforce fixed headings, ban TODOs, verify prose truth or prove product quality. Tests, CI, real target-runtime observation and human review remain the quality authority.

## Quick Sanity Check

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
npx --no-install ty-context validate-context
```

After filling in `project_context/global.md` (and any optional owners), start a fresh agent chat and ask it to summarize the project's goals, non-goals, boundaries and validation entrypoints before editing. If it recovers them accurately without rescanning the repo, the memory surface is doing its job.

For the full design principles and boundaries, see [`DESIGN_PRINCIPLES.md`](../DESIGN_PRINCIPLES.md).
