# Full lifecycle cost framework

Use this reference when comparing option costs or sizing production tradeoffs. Satisfy confirmed product goals first; when outcomes are comparable, prefer lower total cost. Any increase in complexity, latency, or spend must state its concrete improvement, evidence, and added cost.

## Clarify user cost bounds first

Confirm applicable budget, acceptable delivery/maintenance effort, expected production scale, and client/server performance expectations before ranking options. Never invent thresholds or treat unknown pricing, licensing, or performance as zero cost. Fill factual gaps via research and label remaining unknowns explicitly.

## Five cost dimensions

Account only for dimensions relevant to the options, separating **one-off vs. recurring** costs and **current baseline vs. option delta**:

1. **Commercial & licensing compliance**: Paid tiers, commercial licenses, data/asset rights, attribution, caching/redistribution restrictions, and entity-eligibility adaptation. Free, open-source, or publicly accessible does not mean zero commercial cost.
2. **Delivery & integration cost**: Research, implementation, integration, data preparation, migration, verification, and release effort (human/agent time and tooling costs).
3. **Production cloud & infrastructure spend**: Compute, storage, database, API calls, bandwidth, CDN, backups, and observability (fixed + usage-scaled). State what existing infrastructure is reused vs. newly added, verifying real pricing, eligibility, and introductory vs. renewal rates.
4. **Client & server runtime performance cost**: CPU/GPU, memory, disk/cache, network, and battery use alongside latency, frame smoothness, throughput, concurrency, and queueing. Report resource usage and user-facing impact separately—never judge by cloud billing alone.
5. **Ongoing maintenance & exit cost**: Data refreshes, operations, dependency upgrades, incident recovery, vendor lock-in, migration, and retirement risk.

## Accounting discipline

- Record monetary cost, effort, and performance metrics separately—never merge incomparable units into an arbitrary composite score.
- State billing period, scale assumptions, sources, and `measured` / `estimated` / `unknown` status for every figure; avoid double-counting.
- Separate resource savings from cash savings (cash savings count only avoided spend or deferred scaling).
- Scope every benchmark to its actual stage; calculate full end-to-end turnaround and peak load across all required stages separately.
