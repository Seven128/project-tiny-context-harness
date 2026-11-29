# Fresh-Agent Recovery Walkthrough

This illustrative story shows what durable project memory changes across fresh sessions. It is an example, not benchmark evidence.

## The Problem

In a small support-triage service where agents modify queue logic, the code is clear, yet every fresh chat keeps rediscovering the same non-obvious constraints:

- Route tickets without altering the operator review flow.
- Never hand-edit generated API fixtures.
- Queue routing owns triage behavior; notification copy belongs elsewhere.
- Validate changes with `npm test -- queue-routing` and `npm run smoke:support-triage`.
- Retry timing is intentionally conservative because of a prior incident.

Those facts are too specific for a broad README and too durable to leave buried in chat transcripts.

## Initialize and Record Durable Facts

```sh
npm install --save-dev project-tiny-context-harness
npx --no-install ty-context init
npx --no-install ty-context validate-context
```

Record the durable boundaries in `project_context/global.md` (adding optional `architecture.md` or `areas/**` only as separate owners become useful):

```md
# Support Triage

- Goal: route support tickets to the right queue while preserving operator review.
- Non-goals / boundaries: never hand-edit generated API fixtures; do not move notification copy into queue routing; retry timing stays conservative (see queue-routing owner).
- Verification: `npm test -- queue-routing`, then `npm run smoke:support-triage`.
```

## Fresh-Session Recovery

Starting a new chat with `AGENTS.md` + `project_context/**` in place lets the agent recover intent, boundaries and focused checks directly instead of guessing from directory names or running broad unrelated suites.

## What Does Not Change

- Product quality still belongs to tests, CI, runtime observation and human review.
- `validate-context` checks structure and declared local dependencies, not factual truth or code correctness.
- No phase gates, task state or speedup claim are added.
