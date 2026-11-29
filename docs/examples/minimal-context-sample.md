# Minimal Context Sample Project

This walkthrough illustrates a repository after adopting Tiny Context. For the runnable sample itself (code, tests and `validate-context`), see [`examples/minimal-context-sample/`](../../examples/minimal-context-sample/).

## Scenario

A small GitHub issue-labeling service:

- Reads issue title and body text.
- Proposes labels with short reasons.
- Never auto-applies labels without maintainer review.

## Minimal vs. Expanded Shape

Plain `ty-context init` creates only `AGENTS.md`, `<harness-root>/config.yaml`, `project_context/context.toml` and `project_context/global.md`. As a project grows, optional files can be added only where durable non-code facts justify separate owners—for example in `examples/minimal-context-sample/`:

```text
AGENTS.md
.agents/config.yaml
project_context/
  context.toml
  global.md
  architecture.md
  areas/main.md
  areas/main/verification.md
```

- `AGENTS.md`: short project notes plus the `ty-context` managed development contract block.
- `project_context/global.md`: project goal, non-goals (advisory-only boundary) and current ownership pointers.
- `project_context/architecture.md`: component boundaries (webhook parsing vs. label routing vs. reviewed apply).
- `project_context/areas/main.md` & `verification.md`: area contract, code entrypoints and repeatable checks (`npm test`, `npm run validate-context`).

## Sparse Monorepo / Multi-Workspace Variant

Keep Context centralized and add a workspace directory only when that implementation workspace owns durable non-code facts:

```text
project_context/
  areas/
    repository.md
    shared-service.md
  workspaces/
    mobile/
      areas/
        product.md
        verification.md
    miniapp/
      areas/
        product.md
```

Map each represented Context workspace to one repository-relative code root using existing manifest fields:

```toml
[[areas]]
id = "repository"
root = "."
context = "project_context/areas/repository.md"
kind = "repository"
default = true

[[areas]]
id = "mobile-product"
root = "apps/mobile"
context = "project_context/workspaces/mobile/areas/product.md"
kind = "app"

[[context]]
path = "project_context/workspaces/mobile/areas/verification.md"
role = "verification"
read_policy = "on-demand"
triggers = ["mobile test", "mobile verification"]

[[areas]]
id = "miniapp-product"
root = "apps/miniapp"
context = "project_context/workspaces/miniapp/areas/product.md"
kind = "app"

[[areas]]
id = "shared-service"
root = "packages/service"
context = "project_context/areas/shared-service.md"
kind = "service"
```

- Only `repository` is in the default set; `mobile` and `miniapp` remain on-demand.
- Code workspaces without durable non-code facts (for example `packages/eslint-config`) need no Context directory or manifest entry; package/build config remains the complete workspace inventory.
- Reading another workspace's Context expands understanding when dependencies require it, never authorization to edit that workspace. This layout adds no new schema fields, empty-directory requirements or read ACLs.

## Try It

```sh
cd examples/minimal-context-sample
npm test
npm run validate-context
```

## What To Copy vs. Avoid

- **Copy the split**: short `AGENTS.md`, durable facts in `project_context/**`, repeatable validation entrypoints, and actual product tests.
- **Avoid**: phase gates, task progress logs, copied code, credentials or treating `validate-context` as proof of product quality.
