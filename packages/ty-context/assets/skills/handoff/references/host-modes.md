# Host-specific continuation modes

Read this reference when generating a continuation prompt for a host with explicit execution modes (such as Antigravity's ordinary chat, `/goal`, and `/swarm`).

## 1. Choose the mode by phase, token preference, and task shape

- **Preparation incomplete, awaiting plan approval, or implementation not yet authorized**: Use **ordinary chat** (do not select `/goal` or `/swarm`, and do not ask about token preference). Suggest `/plan` or `/plan /grill-me` only if starting a deep requirements interview or fresh design.
- **Implementation explicitly authorized**: Do not default blindly to `/goal`. Check whether the user stated **"token-saving first"** or **"max autonomous progress"**; if unstated, ask a concise two-option question before finalizing the prompt, then select one primary mode:

| Next-turn task shape | Token-saving first | Max autonomous progress |
| --- | --- | --- |
| Small bounded fix or minor wrap-up (a few steps) | **Ordinary chat** | **Ordinary chat** (use `/goal` only if a long verification loop is required) |
| Single main track, strict sequential dependencies, or final integration/gates | **Ordinary chat** (short) or **`/goal`** (multi-step anti-early-stop) | **`/goal`** (with parallel subagents / workflow scripts to close all autonomous steps) |
| Broad multi-module parallel implementation or batch review with clean file boundaries | **`/goal`** (on-demand subagents, no heavy board overhead) | **`/swarm`** (named workers on disjoint file/dir slices + dedicated `@verifier` cross-checking diffs) |

- Do not assume `/goal` and `/swarm` stack in one message; pick one primary mode.

## 2. Mode-specific prompt rules

- **Slash-command safety**: When selecting `/goal`, `/swarm`, or `/plan`, **never put the literal `/command` inside the copyable code block** (pasting plain text does not trigger native slash commands). Place one clear instruction directly above the block:
  `In the new chat input, manually type <command> and select it first, then paste and send the prompt below.`
- **When selecting `/swarm`**: Specify suggested worker roles with **non-overlapping file/directory ownership**, shared contract touchpoints, and `@verifier`'s named verification gates (preserving project constraints such as test rules).
- **When selecting token-saving `/goal` or ordinary chat**: Add a brief reminder to avoid re-reading unchanged files or rerunning already-passed checks without new edits.
- **Persistence honesty**: On hosts without a cross-session native Goal tool (e.g. Antigravity), instruct the next session to maintain persistent state via the unique index and state/objective file—never fabricate `get_goal`/`create_goal`/`update_goal` calls.
