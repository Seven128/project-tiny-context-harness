# Engineering boundaries

Read this reference when designing or modifying module ownership, shared abstractions, failure recovery, trust/compatibility contracts, hot paths, or new dependencies.

## 1. Contracts, ownership, and reuse

- **Preserve product meaning**: Trace the user-visible outcome and invariants before decomposing work. Protect identity, units, time/space coverage, validity, missing/partial data, and failure semantics. Never let a convenient provider field or current limitation silently weaken a requirement; upstream success does not prove downstream effect.
- **Single clear owner**: Inspect live implementation and callers before extending them. Give shared data, state, and business rules one responsible owner with explicit dependency direction and zero circular imports or competing truths.
- **Coherent reuse over superficial extraction**: Search existing code and platform capabilities first. Share rules that must evolve together (including on first implementation), migrate real consumers, and retire displaced paths. A helper is insufficient if callers still duplicate its state transitions, recovery, or presentation policy. Keep simple single-use logic inline; do not merge distinct domain meanings, lifecycles, or trust boundaries merely because code looks similar, and do not invent speculative frameworks.

## 2. Recovery, trust, and compatibility

- **Design recovery alongside the happy path**: Handle failure and lifecycle paths required by the contract or a concrete risk—invalid/missing inputs, partial failure, cancellation, and stale/out-of-order responses. Keep retries bounded and safe; enforce idempotency, concurrency, and transaction boundaries where side effects require them; release requests, subscriptions, files, and native/GPU resources with their owner.
- **Truthful failure semantics**: Use defined degradation semantics where specified; otherwise propagate or surface failures explicitly. Never swallow errors with broad catches or empty/zero/success-shaped defaults. Preserve valid independent results and distinguish unavailable, stale, and genuine zero values.
- **Trust & compatibility boundaries**: Validate untrusted input, authorization, and ownership at the owning execution boundary—type annotations and casts are not runtime validation. Keep secrets and private data out of logs and artifacts. Version persisted or published contracts when compatibility requires it, verify old/new consumers, and provide safe migration/recovery without silently destroying historical data or stranding deployed clients.

## 3. Performance, cost, and bounded capability selection

- **Measure before optimizing**: On affected hot paths, evaluate realistic data volume, algorithmic complexity, call frequency, concurrency, cache lifetime, memory/bundle/storage footprint, and external charges against existing or measured budgets (never invented thresholds). Retain non-sensitive diagnostics to locate real bottlenecks, and never trade away correctness or maintainability for an unmeasured gain.
- **Bounded capability research**: Reuse confirmed choices for routine fixes. Before adopting a new dependency or building substantial custom machinery, compare existing project/platform capabilities and mature alternatives strictly on material gaps (target support, behavior, customization, licensing, maintenance, integration cost, performance). Run a small real runtime trial when uncertainty could flip the decision, record the settled choice and reassessment triggers at the owning Context, and remember research alone never authorizes implementation, purchase, or deployment.
