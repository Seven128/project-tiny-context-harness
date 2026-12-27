# Adopt An Existing Repository

Use this guide when a repository already has code, tests, documentation or agent rules. The goal is to add durable project memory without imposing a staged workflow.

## 1. Inspect Existing Agent Surfaces

Skim existing instruction and project-fact files first:

- `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.agents`, `.cursor/rules`, `.opencode`, `.gemini`, `.codex`, `.github/copilot-instructions.md`
- `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/**`
- Existing test, lint and release commands in `package.json` or CI

Tiny Context preserves surrounding prose in `AGENTS.md` and leaves existing project files untouched. It does not replace project tests, review or CI.

## 2. Initialize Non-Destructively

Requires Node.js 24 or newer:

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init --adopt
npx --no-install ty-context validate-context
```

Plain `init --adopt` adds only:

```text
AGENTS.md                   # appends the managed contract block; preserves user prose
.agent/config.yaml          # or your chosen --harness-folder (e.g. .agents)
project_context/
  context.toml
  global.md
```

Architecture, Areas, verification files and design resources are optional—add them only when durable non-code facts justify separate owners.

## 3. Keep One Shared Memory Contract

Keep durable project facts in one place (`AGENTS.md` + `project_context/**`):

- `CLAUDE.md` / `GEMINI.md`: avoid duplicating project facts; if present, keep host-specific notes minimal and point back to `AGENTS.md` and `project_context/**`.
- Cursor rules: keep editor-specific behavior there, not a second copy of architecture or non-goals.
- Antigravity / OpenCode / Gemini / Codex folders: use them for host config and project Skills, not separate project memory.

Put in `project_context/**` (edited and pruned in place; leave history to Git; for code-related facts, write **only what reading the code cannot show**):
- project goal and explicit non-goals
- rejected alternatives and prevented failure modes (for example, why a query intentionally skips a local TTL cache after a stale-read bug, or why a gesture/engine option was rejected)
- hidden runtime, build/minifier, or platform traps (for example, why a virtualized list's children must stay unwrapped, why factories avoid capturing page closures, or a dev-tool bug requiring real-device verification)
- ownership, dependency, and lifecycle boundaries, plus intent behind non-obvious limits (such as whether a memory/texture constant is a soft pressure target vs. a hard cap) anchored via `owns` (module, runtime-host, or shared-contract owner), each with scope, conditions/exceptions, prevented cost, and reassessment or deletion conditions
- confirmed user decisions and repeatable validation or operational entrypoints

Keep outside `project_context/**`—and **do not migrate durable Context into code comments**:
- code restatements: internal call flows, helper/flag/field inventories, and exact code/CSS/token constants already readable from source (reference the source file or symbol instead)
- mechanical invariants enforceable via **executable** code—shared constants, types, lint, or build/test assertions (enforce those in executable code and delete the prose; never turn durable Context prose into source comments)
- full user docs, API references, release logs, dated append-only change logs, and issue backlogs
- pathless global optimization grab-bags detached from `owns`-routed owners
- task progress, one-off test outputs and debugging transcripts
- visual design files, prototypes and generated exports (keep them outside Context and link from their owning Context when adopted)

## 4. Context Pruning Audit (3-Step Slimming)

When adopting or slimming an existing repository whose docs have grown large, run `npx --no-install ty-context doctor --json` to locate oversized nodes, multi-owner match-set hotspots (with per-file and shared-ancestor breakdowns), `owns`-less constraint docs, stale static `owns`, archived nodes with residual `owns`, and broken internal `#anchor` links, then classify statements in three passes:

1. **Obsolete, restates code-visible details, or dated history → delete**: proactively delete statements that are superseded, have met their deletion condition, describe removed features/traps, or narrate call flows, helper/flag inventories, and copied constants/tokens that reading the code already shows—never rewrite retired notes as history (rely on `grep`/code-search for current implementation and Git for history). When an entire retired Context doc has no remaining live durable facts, delete the file, remove its `context.toml` entry and incoming links, and run `sync` by default; mark a retired doc `role = "archive"` with cleared `owns` only when offline historical reference is intentionally needed. Before deleting, verify in code and current facts that the premise is truly gone—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain.
2. **Enforceable mechanically → move to executable code (never code comments) and delete prose**: turn cross-file cap sync (e.g., matching list limits and cache LRU limits), dependency rules, or payload budgets into executable shared constants, types, lint rules, or lightweight assertions. Never "slim" Context by dumping its prose explanations into source code comments—comments are invisible to `owns` routing before an edit and clutter code.
3. **Code-invisible judgment, rejected alternative, non-goal, or hidden platform/runtime trap → keep in clear, self-contained prose**: place it in the `owns`-anchored module, runtime-host, or shared-contract owner (or declare `routing = "topic-only"` explicitly for genuine repo-wide cross-cutting references) with **scope → conditions/exceptions → prevented cost → reassessment/deletion condition**. Never compress prose into cryptic shorthand, shorten/paraphrase live rules, or trim unrelated small files just to clear a soft byte budget—prefer staying above a soft target over losing live facts, and verify the destination owner preserves every constraint before removing a suspected duplicate. For default files like `global.md`, govern by the total default startup budget (`16 KB` advisory / `24 KB` warning) and offload module-specific rules to on-demand owners rather than splitting `global.md` horizontally; for on-demand docs that still exceed the `24 KB` soft advisory (or approach the `45 KB` single-read truncation warning) after lossless pruning and executable-code enforcement, split cleanly by narrower `owns` (or by independent sub-topic for `topic-only` docs) and re-run `sync` and `doctor` to catch any broken internal Markdown links or `#anchor` fragments.

After editing `project_context/context.toml`, run `npx --no-install ty-context sync` to refresh the derived Context Map inside `AGENTS.md` (enabled by default in `inline_index: "auto"` mode, stepping down deterministically across `full` → `core` → `compact` → `outline` within the 12 KB map / 20 KB `AGENTS.md` safety caps before falling back to pure 3-layer lookup; set `inline_index: false` in `<harness-root>/config.yaml` to opt out).

## 5. Validate and Sanity-Check Recovery

Run structural checks:

```sh
npx --no-install ty-context validate-context
npx --no-install ty-context doctor
```

Then start a fresh agent session and verify it can recover the project's real goal, non-goals, ownership boundaries and validation commands from `AGENTS.md` + `project_context/**` without rescanning the whole repository. Structural validation checks paths and explicitly declared local dependencies—not factual truth or product correctness.
