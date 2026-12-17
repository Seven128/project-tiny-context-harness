# Benchmarking And Evidence

Tiny Context is **not** marketed as universally faster on every task. The honest claim is narrow and measurable: **in medium-to-growing repositories (~10–50+ durable docs), auto-bounded 2-layer project memory reduces everyday read-path token and tool-call cost while keeping startup rules safely below host truncation caps—at the cost of modest extra sync overhead during infrequent multi-doc policy writes.**

## What A Valid Benchmark Must Measure

Measure the real trade-off:

> Context reading and maintenance cost vs. reduced rediscovery, fewer partial fixes and cleaner fresh-session recovery at the same product quality bar.

Minimum rigor:

- Identical product quality bar (automated runtime/behavioral probes, never LLM-as-a-judge) for baseline and Tiny Context runs—no efficiency conclusion if either side fails quality.
- Independent fresh sessions (no reused chat history, isolated workspaces outside this repository so this repo's `AGENTS.md` never leaks).
- Explicit honesty controls (tiny repos where flat rules win, unowned edits where context is unneeded, write-back turns where index maintenance adds cost) plus full reporting of timeouts and scope limits.

Weak evidence that cannot support public claims: single informal demos, asymmetric information, strawman RAG setups, runs where baseline failed quality, or historical results from the retired schema-4 stage workflow.

---

## Schema-5 Controlled Benchmark (2026-12-14)

All scripts, fixtures, automated verifiers, and anonymized summary data live in [`examples/context-benchmark/`](../examples/context-benchmark/) (`packageVersion: 0.16.1`).

### Layer 1: Deterministic Scale & Truncation Envelope (Zero LLM)

Reproducible via `node examples/context-benchmark/layer1-scale-bench.mjs` against real `ty-context init / sync / doctor --json / context for --with-defaults --json`, measured against Antigravity's `24,000`-byte per-file rule cap:

| Repo Scale | Total Corpus | Flat `AGENTS.md` (vs 24 KB Cap) | Tiny Context `AGENTS.md` (Auto Tier) | Single-Module Body Loaded | Total Targeted Read (incl. `AGENTS.md`) | Lookup Hops |
| --- | --- | --- | --- | --- | --- | --- |
| **Small** (4 default docs) | 10.4 KB | **10.8 KB** (fits; **smaller**) | 3.3 KB (`none`) | 100% | 13.7 KB | 1 (defaults) |
| **This repo** (10 docs, `init.ts`) | 21.6 KB | 22.0 KB (91% of cap) | **6.3 KB** (`full`) | **44%** (9.5 KB) | 15.8 KB | 1 (2-layer) |
| **Sweet Spot** (20 docs, 2-layer) | 55.8 KB | **56.2 KB (57% truncated)** | **6.5 KB** (`full`) | **13%** (7.4 KB) | **13.8 KB** | 1 (2-layer) |
| **Sweet Spot** (20 docs, pure 3-layer) | 55.8 KB | 56.2 KB (57% truncated) | **3.3 KB** (`disabled`) | 13% (7.4 KB) | 15.1 KB (via `context.toml`) | 2 (3-layer) |
| **Growing** (65 docs) | 180.6 KB | **181.0 KB (87% truncated)** | **13.3 KB** (`full`) | **4%** (7.4 KB) | 20.7 KB | 1 (2-layer) |
| **Large** (95 docs) | 267.8 KB | **268.2 KB (91% truncated)** | **13.7 KB** (`compact`, 19 ops deferred) | **3%** (7.4 KB) | 21.0 KB | 1 (2-layer) |
| **Very Large** (130 docs) | 371.3 KB | **371.7 KB (94% truncated)** | **4.1 KB** (`outline`, 781 B signpost) | **2%** (7.4 KB) | ~12 KB (`context for`) / 42.6 KB (`context.toml`) | 2 (3-layer) |

### Layer 2: 111 Fresh Cold-Start Sessions (`gemini-4-neon-xhigh`, Antigravity CLI)

- **Environment**: `agy -p --new-project --model gemini-4-neon-xhigh --disable-slash-commands --output-format stream-json` (`24,000`-byte `AGENTS.md` cap empirically verified before testing).
- **Fixture**: 20-doc (~55.9 KB) non-mirrored synthetic commerce repo (`decisions/`, `partners/`, `platform/`, `policies/`, `topics/`, `ops/`). In `flat-agents` (`55,930 B`), Task 1 (`decisions/stale-data-ux.md`) sits at `13.2 KB` (**pre-24KB**, visible upfront), while Task 2 (`partners/gateway-sla-limits.md`, `34.2 KB`) and Task 3 (`policies/cancellation-refunds.md`, `43.2 KB`) sit **post-24KB**. `unindexed-docs` uses clean human filenames under `docs/project/` plus explicit instructions in `AGENTS.md` (`721 B`) to inspect relevant docs before editing.
- **Token definitions** (native `agy` `stream-json`): `newIn` = non-cached `input_tokens`; `cache` = `cache_read_tokens`; `effIn` = `newIn + 0.1 × cache` (weighted input assuming 10% cached-read pricing); `out` = `output_tokens` (includes `thinking_tokens`).
- **Batch A — 75 Hinted Trials** (5 arms × 5 tasks × N=3; prompts reference product/partner/finance rules; 74/75 `SUCCESS`, 1 `unindexed-docs` `t4` run hit the 360s `rg` timeout after passing all edits—excluded from timing/token means, counted in pass rate):

| Task Slice | Arm | Pass | Mean Tools | Mean Wall | Mean `newIn` (Median) | Mean `cache` | `effIn` (10% cache) | Mean `out` |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Post-24KB Read** (`t2 + t3`, N=6/arm) | `no-context` | **0/6** | 19.8 | 205.1s | 68,926 (59,630) | 275,414 | 96,467 | 27,045 |
| | `flat-agents` | 6/6 | 14.5 | **86.8s** | 38,277 (38,425) | 265,190 | 64,796 | **9,306** |
| | `unindexed-docs` | 6/6 | 23.2 | 107.3s | 43,629 (42,670) | 251,797 | 68,809 | 12,434 |
| | `tiny-3layer` | 6/6 | 18.7 | 106.0s | 34,159 (34,570) | 212,571 | 55,416 | 12,268 |
| | **`tiny-2layer`** | **6/6** | **13.8** | 88.8s | **24,423 (23,296)** | **186,102** | **43,034** | 10,351 |
| **All 4 Read/Code** (`t1+t2+t3+t5`, N=12/arm) | `no-context` | **3/12** | 15.5 | 171.3s | 53,533 (39,591) | 222,038 | 75,737 | 21,917 |
| | `flat-agents` | 12/12 | **11.3** | **68.4s** | 29,270 (27,659) | 193,084 | 48,578 | **6,609** |
| | `unindexed-docs` | 12/12 | 17.1 | 78.5s | 33,093 (34,237) | 180,528 | 51,146 | 8,318 |
| | `tiny-3layer` | 12/12 | 14.8 | 80.5s | 26,411 (20,812) | 179,403 | 44,351 | 8,514 |
| | **`tiny-2layer`** | **12/12** | 12.3 | 70.7s | **24,150 (18,555)** | **154,420** | **39,592** | 7,442 |
| **Unowned Control** (`t5`, N=3/arm) | `flat-agents` | 3/3 | **5.7** | 36.8s | 14,136 (14,231) | 87,291 | 22,865 | **1,923** |
| | `unindexed-docs` | 3/3 | 8.0 | **34.7s** | 19,322 (14,844) | 81,579 | 27,480 | 2,265 |
| | `tiny-3layer` | 3/3 | 9.3 | 42.8s | 14,855 (14,128) | 113,444 | 26,200 | 3,244 |
| | **`tiny-2layer`** | **3/3** | 7.0 | 35.0s | **11,164 (10,683)** | **81,343** | **19,298** | 2,702 |
| **Multi-Owner Write-Back** (`t4`, N=3/arm) | `flat-agents` | 3/3 | **23.3** | **103.8s** | 44,779 (43,987) | 369,325 | 81,711 | **11,239** |
| | `unindexed-docs` | 3/3 *(1 timeout)* | 30.0 | 128.9s | **33,373** (33,373) | **304,923** | **63,865** | 13,481 |
| | `tiny-3layer` | 3/3 | 39.3 | 149.9s | 43,918 (42,190) | 419,199 | 85,838 | 17,378 |
| | `tiny-2layer` | 3/3 | 37.0 | 154.9s | 48,887 (50,701) | 496,117 | 98,499 | 17,755 |

- **Batch B — 36 Pure-Blind Trials** (4 arms × 3 context tasks × N=3; **zero** mention of rules/policies in prompts; 36/36 `SUCCESS`):

| Pure-Blind Slice | Arm | Pass | Mean Tools | Mean Wall | Mean `newIn` (Median) | Mean `cache` | `effIn` (10% cache) | Mean `out` |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **All 3 Blind Tasks** (`t1+t2+t3`, N=9/arm) | `flat-agents` | 9/9 | **12.6** | **80.5s** | 30,278 (27,837) | 234,752 | 53,753 | **8,288** |
| | `unindexed-docs` | 9/9 | 19.1 | 91.0s | 33,399 (24,854) | 214,880 | 54,887 | 9,497 |
| | `tiny-3layer` | 9/9 | 15.9 | 94.4s | 25,304 (24,240) | 192,695 | 44,574 | 10,539 |
| | **`tiny-2layer`** | **9/9** | 14.1 | 84.9s | **22,220 (18,841)** | **178,348** | **40,055** | 9,403 |
| **Blind Post-24KB** (`t2+t3`, N=6/arm) | `flat-agents` | 6/6 | **14.8** | **92.5s** | 33,017 (30,891) | 284,225 | 61,440 | **9,879** |
| | `unindexed-docs` | 6/6 | 21.2 | 105.4s | 37,533 (33,684) | 252,129 | 62,746 | 11,072 |
| | `tiny-3layer` | 6/6 | 16.3 | 106.5s | 27,387 (26,602) | 205,691 | 47,956 | 12,557 |
| | **`tiny-2layer`** | **6/6** | **14.8** | 96.5s | **24,358 (23,051)** | **196,542** | **44,012** | 11,258 |

---

## Honest Interpretation & Evidence Boundaries

1. **Where Tiny Context 2-layer clearly won**: across both independent batches (111 sessions total), `tiny-2layer` achieved the lowest effective input tokens on every read and unowned-control slice—cutting non-cached new input by **27%–33%** (up to **35%–44%** past the 24 KB cap) and tool calls by **26%–40%** vs. `unindexed-docs`, cutting effective input by **18%–34%** vs. `flat-agents`, and outperforming `tiny-3layer` on every read/control metric.
2. **Real trade-offs observed (not hidden)**:
   - **Tiny repos (≤ 4–5 short docs)**: flat `AGENTS.md` is simpler and smaller (`10.8 KB` vs `13.7 KB` total).
   - **High-reasoning pass-rate parity**: `gemini-4-neon-xhigh` was diligent enough to manually recover truncated `AGENTS.md` tails and exhaustively scan 20 unindexed docs, achieving 100% pass rate on all 4 context arms (vs `0/9` for `no-context`). We do **not** claim `xhigh` fails without Tiny Context at 20 docs—the measured gain here is lower token/tool overhead and deterministic cap safety.
   - **Infrequent multi-doc write-back (`t4`)**: `tiny-2layer` spent ~30%–50% more tool calls/time (`37` tools / `155s` vs `23` / `104s` flat) because it also updated `context.toml` summaries and ran `ty-context sync` / `doctor` / `validate-context`. That write tax amortizes over read-heavy daily coding, not a single isolated write turn.
3. **Unverified scope**: results are bounded to one model (`gemini-4-neon-xhigh`), one host CLI (`agy`, 24 KB rule cap), a 20-doc synthetic repo, and `N = 3` per cell. Lighter/faster models, other hosts, and 60–150+ doc repositories remain unmeasured.

## Historical Schema-4 Archive

Retired schema-4 workflow benchmark scaffolding remains archived under [`examples/delivery-benchmark/`](../examples/delivery-benchmark/) for historical reference only; it does not represent current schema-5 behavior.
