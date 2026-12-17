# Tiny Context Benchmark Suite (Schema 5)

Reproducible two-layer benchmark comparing **Tiny Context (default 2-layer auto-bounded)** against repo-native alternatives (`no-context`, `flat-agents`, `unindexed-docs`, and `tiny-3layer`) on realistic project memory workloads.

## What Is Included

| File | Purpose |
| --- | --- |
| `layer1-scale-bench.mjs` | Zero-LLM deterministic benchmark across 4–130 docs (plus this repository) measuring startup bytes, 24 KB single-file cap survival, targeted single-module read ratios, and automatic 5-stage degradation tiers via the real `ty-context` CLI. |
| `fixture.mjs` | Materializes the 20-doc (~55.9 KB) non-mirrored synthetic commerce repo (`Nimbus Commerce`) across all 5 arms with clean Git baselines. |
| `verifiers.mjs` | Automated runtime behavioral probes (zero LLM-as-a-judge) verifying unit tests, code-invisible business/partner/UX rules, multi-owner in-place write-back, and anti-code-comment boundaries. |
| `runner.mjs` | Batch runner for the 5-arm × 5-task hinted suite via isolated `agy -p --new-project` cold starts. |
| `blind-runner.mjs` | Batch runner for the 4-arm × 3-task pure-blind (*unknown-unknown*) recall suite with zero policy/rule hints in prompts. |
| `summarize.mjs` | Aggregates raw per-trial JSON records into mean/median statistics. |
| `results/2026-12-14-summary.json` | Anonymized summary of Layer 1 deterministic measurements plus the 111-session `gemini-4-neon-xhigh` run (75 hinted + 36 pure-blind trials; no conversation IDs or host paths). |

## Reproducing Locally

1. Build the local CLI first from the repository root:
   ```sh
   npm run build --workspace project-tiny-context-harness
   ```
2. Run **Layer 1** (deterministic, ~3 seconds, zero LLM tokens):
   ```sh
   node examples/context-benchmark/layer1-scale-bench.mjs
   ```
3. Run **Layer 2** (requires an authenticated `agy` CLI and an external scratch directory outside this repository so workspace rules do not leak):
   ```sh
   node examples/context-benchmark/runner.mjs --out-dir ../ty-context-bench-out --model gemini-4-neon-xhigh --runs 3 --concurrency 5
   node examples/context-benchmark/blind-runner.mjs --out-dir ../ty-context-bench-out --model gemini-4-neon-xhigh --runs 3 --concurrency 5
   node examples/context-benchmark/summarize.mjs ../ty-context-bench-out/results/gemini-4-neon-xhigh
   ```

For full interpretation, trade-offs, and evidence boundaries, see [`docs/benchmarking.md`](../../docs/benchmarking.md).
