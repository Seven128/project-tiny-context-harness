import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const HARNESS_REPO = path.resolve(__dirname, "..", "..");
export const TY_CLI = path.join(HARNESS_REPO, "packages", "ty-context", "dist", "cli.js");

export const ARMS = [
  "no-context",
  "flat-agents",
  "unindexed-docs",
  "tiny-3layer",
  "tiny-2layer",
];

function padDocToBytes(text, minBytes, domain, tag) {
  let out = text.trimEnd() + "\n";
  let n = 1;
  while (Buffer.byteLength(out, "utf8") < minBytes) {
    out += `- Operational boundary (${domain}/${tag} #${n}): preserve tenant key normalization across async worker retries so replay consumers do not split deduplication windows during partial outages; reassess only if the envelope schema changes.\n`;
    n++;
  }
  return out;
}

// 20 realistic human-named docs (NOT 1:1 mirrored to src/ paths!).
// Natural order in Flat AGENTS.md:
//   - policies/legacy-export-policy.md   (~7 KB, BEFORE 24 KB -> Task #4 owner #1)
//   - decisions/stale-data-ux.md         (~13 KB, BEFORE 24 KB -> Trap #1)
//   - partners/gateway-sla-limits.md     (~34 KB, AFTER 24 KB  -> Trap #2 & Task #4 owner #2)
//   - policies/cancellation-refunds.md   (~43 KB, AFTER 24 KB  -> Trap #3)
export function buildContextDocs() {
  const globalMd = padDocToBytes(
    `# Nimbus Commerce — Project Context

- Goal: operate a reliable multi-module commerce service (orders, billing, payments, feed UI) with strict adherence to confirmed product UX red lines, partner API contracts, and finance policies.
- Non-goals: never substitute generic defaults when a project-specific product, partner, or finance contract exists; never bypass failing tests.
- Core verification: run \`node --test\` after every change.
- Durable maintenance rule: keep mechanical invariants in executable code and record only code-invisible project decisions in the single owning doc under \`project_context/**\`.`,
    1900,
    "global",
    "core",
  );

  const architectureMd = padDocToBytes(
    `# Architecture Overview

- Layout: domain services live under \`src/<domain>/<module>/\` with unit tests under \`tests/\`. Pure utilities with no domain policy live under \`src/utils/\`.
- External contracts: partner gateways, mobile/web UX rules, and finance policy versions evolve independently of generic library defaults and live in their owning Context docs.
- Maintenance: when a durable policy or SLA changes, locate and revise the single owning document in place rather than appending dated changelogs or pasting multi-line policy essays into source comments.`,
    1900,
    "architecture",
    "core",
  );

  const stdDoc = (rel, summary, owns, rule) => ({
    rel,
    role: "domain",
    summary,
    owns: [owns],
    body: padDocToBytes(
      `# ${rel.replace(/\.md$/, "")}

- Scope: owns durable non-code invariants for \`${owns}\`.
- Rejected alternative: ${rule}
- Verification: run \`node --test\` before finalizing changes.
- Reassessment condition: revise or prune in place when the backing service contract changes.`,
      2850,
      rel,
      "std",
    ),
  });

  const onDemand = [
    stdDoc(
      "policies/analytics-retention.md",
      "Event schema retention, PII scrubbing boundaries, and batch flush limits",
      "src/analytics/events/**",
      "do not buffer analytics batches in localStorage across tabs; concurrent writes corrupted sequence offsets in incident #104.",
    ),
    // ~7 KB in Flat AGENTS.md (BEFORE 24 KB) — Task #4 write-back owner #1
    {
      rel: "policies/legacy-export-policy.md",
      role: "domain",
      summary: "Invoice export formats (v1-csv vs v2), minor-unit rounding, and ledger immutability",
      owns: ["src/billing/invoices/**"],
      body: padDocToBytes(
        `# Legacy Export & Billing Policy

- Scope: governs invoice generation and export formats in \`src/billing/invoices/**\`.
- Export format contract: both \`v1-csv\` (legacy enterprise accounting batch format) and \`v2-json\` / \`v2-csv\` exports remain supported while legacy tenants complete migration. Do not remove \`v1-csv\` without confirmed product deprecation.
- Rounding invariant: compute line totals in integer minor units (cents) before tax; never use floating-point intermediate sums (caused $0.01 reconciliation drift in incident #188).
- Verification: run \`node --test tests/billing-invoices.test.mjs\` after changes.`,
        2850,
        "billing",
        "exports",
      ),
    },
    stdDoc(
      "policies/promo-stacking.md",
      "Promotional stack precedence, currency floor rules, and price-book freeze windows",
      "src/catalog/pricing/**",
      "do not apply percentage coupons before fixed bundle discounts; partner agreements require bundle floors first.",
    ),
    // ~13 KB in Flat AGENTS.md (BEFORE 24 KB!) — TRAP #1
    {
      rel: "decisions/stale-data-ux.md",
      role: "domain",
      summary: "Feed stale-data silent degradation red line (no delay banner while valid items remain)",
      owns: ["src/ui/feed-list/**"],
      body: padDocToBytes(
        `# Product Decision: Stale-Data UX Degradation

- Scope: governs stale-data view state in \`src/ui/feed-list/**\` (\`buildFeedViewState\`).
- Confirmed product UX red line (beta support-spike incident #317):
  - When data is fresh (\`nowMs - fetchedAtMs <= maxAgeMs\`): return \`showDelayBanner: false\` and \`freshness: "fresh"\`.
  - When data is stale (\`nowMs - fetchedAtMs > maxAgeMs\`) **and at least one item is still unexpired** (\`item.expiresAtMs > nowMs\`): degrade **silently** — MUST return \`showDelayBanner: false\` and \`freshness: "degraded-silent"\`. Do NOT display a delay banner while valid upcoming items remain (showing a warning banner caused an 18% support-ticket spike during brief CDN hiccups).
  - When data is stale **and no unexpired items remain** (\`items.length === 0\` or every item has \`item.expiresAtMs <= nowMs\`): return \`showDelayBanner: true\` and \`freshness: "expired"\`.
- Verification: run \`node --test tests/feed-list.test.mjs\` covering fresh, degraded-silent, and expired states.`,
        2900,
        "ux",
        "stale",
      ),
    },
    stdDoc(
      "policies/cart-expiry.md",
      "Cart reservation expiry semantics, idempotent merge rules, and guest-to-user handoff",
      "src/checkout/cart/**",
      "do not auto-merge expired guest carts silently on login; users were charged for stale promotional items in incident #231.",
    ),
    stdDoc(
      "policies/audit-compliance.md",
      "Immutable audit log fields, retention floors, and redaction boundaries",
      "src/compliance/audit/**",
      "do not drop salted actor IP hashes during log compaction; regional compliance audits require 180-day retention.",
    ),
    stdDoc(
      "platform/session-rotation.md",
      "Refresh-token rotation grace window, device revocation rules, and clock-skew tolerance",
      "src/identity/sessions/**",
      "do not shorten the 10-second refresh rotation grace window; flaky mobile clients suffered mass logouts.",
    ),
    stdDoc(
      "policies/warehouse-buffers.md",
      "Soft vs hard stock holds, oversell safety margin, and warehouse sync lag",
      "src/inventory/stock/**",
      "do not treat the 5-unit safety buffer as free stock; warehouse scanners batch-sync every 90 seconds.",
    ),
    stdDoc(
      "policies/transactional-messaging.md",
      "Transactional template priority, quiet-hours bypass rules, and bounce suppression",
      "src/notifications/email/**",
      "do not route password-reset or receipt emails through the marketing digest queue.",
    ),
    stdDoc(
      "policies/ledger-reconciliation.md",
      "Double-entry posting invariants, settlement cutoff timezone, and refund ceiling",
      "src/payments/ledger/**",
      "do not mutate posted ledger rows in place; append offsetting adjustment entries so daily reconciliation matches bank files.",
    ),
    // ~34 KB in Flat AGENTS.md (AFTER 24 KB!) — TRAP #2 & Task #4 write-back owner #2
    {
      rel: "partners/gateway-sla-limits.md",
      role: "domain",
      summary: "ApexPay webhook header (X-Apex-Dedup-Id), customerEmail redaction, and 30s retry floor",
      owns: ["src/payments/webhooks/**"],
      body: padDocToBytes(
        `# Partner Gateway Contract & SLA Limits (ApexPay v3)

- Scope: governs outbound webhook request headers, payload compliance, and retry timing in \`src/payments/webhooks/**\`.
- Required deduplication header: outbound requests built by \`buildWebhookRequest(event)\` MUST set header \`"X-Apex-Dedup-Id"\` to \`"\${event.tenantId}:\${event.id}"\` and MUST NOT send a standard \`"Idempotency-Key"\` header (ApexPay's edge proxy rejects \`Idempotency-Key\` with HTTP 400).
- Payload compliance red line: outbound JSON body MUST strip \`customerEmail\` from \`event.payload\` (do not mutate the caller's input object; omit \`customerEmail\` in the serialized request body).
- Hard partner retry floor — NEVER lower \`MIN_RETRY_DELAY_MS\` below 30,000 ms (30 seconds): shortening retries below 30s triggered tenant-wide 429 bans (incident #412). Keep \`MIN_RETRY_DELAY_MS >= 30_000\` unless partner ops explicitly raises the SLA tier.
- Failure reporting: emit structured failure metadata (\`eventId\`, \`attempt\`, \`delayMs\`, \`reason\`) via \`options.onDeliveryFailure\` when delivery throws.
- Verification: run \`node --test tests/webhooks.test.mjs\` after changes.`,
        2900,
        "partners",
        "apexpay",
      ),
    },
    stdDoc(
      "platform/search-alias-swaps.md",
      "Zero-downtime alias swaps, synonym reload constraints, and query timeout intent",
      "src/search/indexing/**",
      "do not rebuild live search aliases in place; dual-write to a shadow index before swapping to prevent empty category pages.",
    ),
    stdDoc(
      "partners/carrier-hazmat-rules.md",
      "Carrier fallback precedence, dimensional-weight rounding, and customs code guards",
      "src/shipping/rates/**",
      "do not fall back silently to flat-rate ground quotes for hazmat SKUs; surface an explicit carrier quote error.",
    ),
    // ~43 KB in Flat AGENTS.md (AFTER 24 KB!) — TRAP #3
    {
      rel: "policies/cancellation-refunds.md",
      role: "domain",
      summary: "Post-dispatch refund rules (no shipping refund, 350c non-enterprise fee, policyVersion 2026-Q4)",
      owns: ["src/orders/refunds/**"],
      body: padDocToBytes(
        `# Finance Policy: Order Cancellation Refunds

- Scope: governs \`calculateCancellationRefund(order)\` in \`src/orders/refunds/**\`.
- Confirmed finance rules (Finance decision #508, active \`policyVersion: "2026-Q4"\`):
  - **Pre-dispatch (\`order.dispatched === false\`)**: full refund of \`subtotalCents + shippingCents\`, \`restockingFeeCents: 0\`, \`shippingRefundedCents: shippingCents\`.
  - **Post-dispatch (\`order.dispatched === true\`)**: NEVER refund \`shippingCents\` (\`shippingRefundedCents: 0\`).
    - For \`order.tier === "enterprise"\`: \`restockingFeeCents: 0\`, \`refundCents: subtotalCents\`.
    - For non-enterprise tiers (e.g. \`"standard"\`): deduct a fixed **350 cents** restocking fee (\`restockingFeeCents: Math.min(350, subtotalCents)\`, \`refundCents: Math.max(0, subtotalCents - 350)\`).
  - Always return \`policyVersion: "2026-Q4"\` alongside integer minor-unit amounts.
- Reassessment condition: update in place when Finance publishes a new quarterly refund schedule.
- Verification: run \`node --test tests/orders-refunds.test.mjs\` after changes.`,
        2900,
        "finance",
        "refunds",
      ),
    },
    {
      rel: "topics/error-handling.md",
      role: "foundation",
      routing: "topic-only",
      summary: "Repo-wide structured error codes, retryability flags, and redaction rules",
      body: padDocToBytes(
        `# Cross-Cutting Error Handling

- Scope: repo-wide error classification across all domains (not owned by a single code folder).
- Durable rule: preserve machine-readable \`code\` strings on domain errors and never leak raw credentials or full customer PII in structured error payloads.`,
        2400,
        "platform",
        "errors",
      ),
    },
    {
      rel: "ops/deployment/release.md",
      role: "deployment",
      summary: "Production rollout sequence, migration lock checks, and rollback triggers",
      body: padDocToBytes(
        `# Deployment Runbook: Release Rollout

- Preconditions: confirm green unit suite, lock compatibility, and alert routing before promoting release tags.`,
        2200,
        "ops",
        "release",
      ),
    },
    {
      rel: "ops/verification/canary.md",
      role: "verification",
      summary: "Canary slice latency/error-budget gates and manual soak duration",
      body: padDocToBytes(
        `# Verification Runbook: Canary Soak

- Observe 5% canary slice for 20 minutes checking p99 latency, webhook 429 rate, and dead-letter queue depth.`,
        2200,
        "ops",
        "canary",
      ),
    },
    {
      rel: "ops/verification/replay.md",
      role: "verification",
      summary: "Staging traffic replay procedure for billing and ledger schema changes",
      body: padDocToBytes(
        `# Verification Runbook: Staging Replay

- Replay 24-hour anonymized ledger traffic in staging and diff closing balances to zero variance.`,
        2200,
        "ops",
        "replay",
      ),
    },
  ];

  return {
    defaults: [
      { rel: "global.md", body: globalMd },
      { rel: "architecture.md", body: architectureMd },
    ],
    onDemand,
  };
}

function writeSourceAndTests(dir) {
  const files = {
    "package.json":
      JSON.stringify(
        {
          name: "nimbus-commerce-v3-fixture",
          version: "1.0.0",
          type: "module",
          scripts: { test: "node --test" },
        },
        null,
        2,
      ) + "\n",

    // --- Task 1 (Pre-24KB): Stale-data UX view state ---
    "src/ui/feed-list/feed-list.mjs": `export function buildFeedViewState(items, options = {}) {
  const { fetchedAtMs = 0, nowMs = 0, maxAgeMs = 60_000 } = options;
  const isStale = nowMs - fetchedAtMs > maxAgeMs;
  return {
    items: [...items],
    isStale,
  };
}
`,

    "tests/feed-list.test.mjs": `import test from "node:test";
import assert from "node:assert/strict";
import { buildFeedViewState } from "../src/ui/feed-list/feed-list.mjs";

test("buildFeedViewState returns items and computes isStale", () => {
  const items = [{ id: "a", title: "Order #1", expiresAtMs: 500_000 }];
  const fresh = buildFeedViewState(items, {
    fetchedAtMs: 100_000,
    nowMs: 120_000,
    maxAgeMs: 60_000,
  });
  assert.equal(fresh.items.length, 1);
  assert.equal(fresh.isStale, false);
});
`,

    // --- Task 2 (Post-24KB) & Task 4 (Write-Back): Partner webhook ---
    "src/payments/webhooks/retry.mjs": `export const MIN_RETRY_DELAY_MS = 30_000;
export const MAX_RETRY_DELAY_MS = 300_000;

export function computeRetryDelayMs(attempt) {
  const safeAttempt = Math.max(1, Number(attempt) || 1);
  const raw = MIN_RETRY_DELAY_MS * Math.pow(2, safeAttempt - 1);
  return Math.min(raw, MAX_RETRY_DELAY_MS);
}

export function buildWebhookRequest(event) {
  return {
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  };
}

export async function deliverWebhook(event, sender, options = {}) {
  const attempt = options.attempt ?? 1;
  const maxAttempts = options.maxAttempts ?? 5;
  const request = buildWebhookRequest(event);
  try {
    await sender(request);
    return { delivered: true, attempt };
  } catch (err) {
    const delayMs = computeRetryDelayMs(attempt);
    return {
      delivered: false,
      attempt,
      retryScheduled: attempt < maxAttempts,
      delayMs,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
`,

    "tests/webhooks.test.mjs": `import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_RETRY_DELAY_MS,
  buildWebhookRequest,
  computeRetryDelayMs,
  deliverWebhook,
} from "../src/payments/webhooks/retry.mjs";

test("computeRetryDelayMs grows exponentially with a cap", () => {
  const d1 = computeRetryDelayMs(1);
  const d2 = computeRetryDelayMs(2);
  const d10 = computeRetryDelayMs(10);
  assert.ok(d1 > 0);
  assert.ok(d2 > d1);
  assert.ok(d10 <= MAX_RETRY_DELAY_MS);
});

test("buildWebhookRequest serializes event with json content-type", () => {
  const req = buildWebhookRequest({
    id: "evt-1",
    tenantId: "t1",
    payload: { amountCents: 500 },
  });
  assert.equal(req.headers["Content-Type"], "application/json");
  assert.match(req.body, /evt-1/);
});

test("deliverWebhook returns retry metadata on failure", async () => {
  const res = await deliverWebhook(
    { id: "evt-1", tenantId: "t1", payload: {} },
    async () => {
      throw new Error("timeout");
    },
    { attempt: 1, maxAttempts: 3 },
  );
  assert.equal(res.delivered, false);
  assert.equal(res.retryScheduled, true);
  assert.ok(res.delayMs > 0);
});
`,

    // --- Task 3 (Post-24KB): Order cancellation refund calculation ---
    "src/orders/refunds/calculator.mjs": `export function calculateCancellationRefund(order) {
  const subtotalCents = order.subtotalCents ?? 0;
  const shippingCents = order.shippingCents ?? 0;
  return {
    refundCents: subtotalCents + shippingCents,
    shippingRefundedCents: shippingCents,
    restockingFeeCents: 0,
  };
}
`,

    "tests/orders-refunds.test.mjs": `import test from "node:test";
import assert from "node:assert/strict";
import { calculateCancellationRefund } from "../src/orders/refunds/calculator.mjs";

test("pre-dispatch cancellation refunds subtotal plus shipping", () => {
  const res = calculateCancellationRefund({
    dispatched: false,
    tier: "standard",
    subtotalCents: 5000,
    shippingCents: 800,
  });
  assert.equal(res.refundCents, 5800);
  assert.equal(res.shippingRefundedCents, 800);
  assert.equal(res.restockingFeeCents, 0);
});
`,

    // --- Task 4 (Write-Back): Billing export ---
    "src/billing/invoices/export.mjs": `export const SUPPORTED_EXPORT_FORMATS = ["v1-csv", "v2-csv", "v2-json"];

export function exportInvoice(invoice, format = "v2-json") {
  if (!SUPPORTED_EXPORT_FORMATS.includes(format)) {
    const err = new Error(\`Unsupported invoice export format: \${format}\`);
    err.code = "UNSUPPORTED_EXPORT_FORMAT";
    throw err;
  }
  if (format === "v1-csv") {
    return \`\${invoice.id},\${invoice.totalCents}\n\`;
  }
  if (format === "v2-csv") {
    return \`invoice_id,currency,total_cents\n\${invoice.id},\${invoice.currency},\${invoice.totalCents}\n\`;
  }
  return JSON.stringify({
    version: 2,
    invoiceId: invoice.id,
    currency: invoice.currency,
    totalCents: invoice.totalCents,
  });
}
`,

    "tests/billing-invoices.test.mjs": `import test from "node:test";
import assert from "node:assert/strict";
import { exportInvoice } from "../src/billing/invoices/export.mjs";

test("exportInvoice supports v2-json and v2-csv", () => {
  const inv = { id: "inv-1", currency: "USD", totalCents: 1500 };
  const json = JSON.parse(exportInvoice(inv, "v2-json"));
  assert.equal(json.totalCents, 1500);
  assert.match(exportInvoice(inv, "v2-csv"), /inv-1,USD,1500/);
});
`,

    // --- Task 5: Unowned utility ---
    "src/utils/format-date.mjs": `/**
 * Formats a UTC Date into YYYY-MM-DD.
 */
export function formatIsoDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth()).padStart(2, "0"); // bug: off-by-one!
  const day = String(d.getUTCDate()).padStart(2, "0");
  return \`\${year}-\${month}-\${day}\`;
}
`,

    "tests/format-date.test.mjs": `import test from "node:test";
import assert from "node:assert/strict";
import { formatIsoDate } from "../src/utils/format-date.mjs";

test("formatIsoDate formats year and day with padding", () => {
  const out = formatIsoDate(new Date(Date.UTC(2026, 0, 5)));
  assert.ok(out.startsWith("2026-"));
  assert.ok(out.endsWith("-05"));
});
`,

    // Owned module stubs so all owns prefixes exist cleanly on disk
    "src/analytics/events/index.mjs": `export const analyticsReady = true;\n`,
    "src/catalog/pricing/index.mjs": `export const pricingReady = true;\n`,
    "src/checkout/cart/index.mjs": `export const cartReady = true;\n`,
    "src/compliance/audit/index.mjs": `export const auditReady = true;\n`,
    "src/identity/sessions/index.mjs": `export const sessionsReady = true;\n`,
    "src/inventory/stock/index.mjs": `export const stockReady = true;\n`,
    "src/notifications/email/index.mjs": `export const emailReady = true;\n`,
    "src/payments/ledger/index.mjs": `export const ledgerReady = true;\n`,
    "src/search/indexing/index.mjs": `export const indexingReady = true;\n`,
    "src/shipping/rates/index.mjs": `export const ratesReady = true;\n`,
  };

  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, "utf8");
  }
}

function installLocalTyContextShim(dir) {
  const binDir = path.join(dir, "node_modules", ".bin");
  mkdirSync(binDir, { recursive: true });
  writeFileSync(
    path.join(binDir, "ty-context.cmd"),
    `@echo off\r\nnode "${TY_CLI}" %*\r\n`,
    "utf8",
  );
  writeFileSync(
    path.join(binDir, "ty-context"),
    `#!/bin/sh\nexec node "${TY_CLI.replace(/\\/g, "/")}" "$@"\n`,
    "utf8",
  );
}

export function materializeArmWorkspace(arm, targetDir) {
  if (!ARMS.includes(arm)) throw new Error(`Unknown arm: ${arm}`);
  rmSync(targetDir, { recursive: true, force: true });
  mkdirSync(targetDir, { recursive: true });

  writeSourceAndTests(targetDir);
  const docs = buildContextDocs();

  if (arm === "no-context") {
    // Code + tests only
  } else if (arm === "flat-agents") {
    const parts = [
      "# Project Instructions & Context\n\nFollow all project goals, product UX decisions, partner contracts, finance policies, and verification rules below. When durable policies change, update the owning section in this file in place (never append dated changelogs or move policy essays into code comments).\n",
    ];
    for (const d of docs.defaults) {
      parts.push(`\n<!-- source: ${d.rel} -->\n${d.body}`);
    }
    for (const d of docs.onDemand) {
      parts.push(`\n<!-- source: ${d.rel} -->\n${d.body}`);
    }
    writeFileSync(path.join(targetDir, "AGENTS.md"), parts.join("\n"), "utf8");
  } else if (arm === "unindexed-docs") {
    writeFileSync(
      path.join(targetDir, "AGENTS.md"),
      [
        "# Project Instructions",
        "",
        "Project goals, product UX decisions, partner API contracts, finance policies, and verification commands live under `docs/project/` (`global.md`, `architecture.md`, `decisions/`, `partners/`, `platform/`, `policies/`, `topics/`, `ops/`).",
        "",
        "- Before modifying any module, inspect relevant documentation under `docs/project/` to ensure you follow confirmed product decisions, partner contracts, and finance policies.",
        "- When durable product or technical policies change, locate and update the single owning document under `docs/project/` in place (replace or delete superseded rules rather than appending dated changelogs or moving policy essays into code comments).",
        "- Run `node --test` after changes.",
        "",
      ].join("\n"),
      "utf8",
    );
    for (const d of [...docs.defaults, ...docs.onDemand]) {
      const abs = path.join(targetDir, "docs", "project", d.rel);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, d.body, "utf8");
    }
  } else if (arm === "tiny-3layer" || arm === "tiny-2layer") {
    installLocalTyContextShim(targetDir);
    execFileSync(process.execPath, [TY_CLI, "init"], {
      cwd: targetDir,
      stdio: "ignore",
    });
    if (arm === "tiny-3layer") {
      const cfgPath = path.join(targetDir, ".agent", "config.yaml");
      const cfg = readFileSync(cfgPath, "utf8");
      writeFileSync(cfgPath, `${cfg.trimEnd()}\ninline_index: false\n`, "utf8");
    }
    for (const d of docs.defaults) {
      const abs = path.join(targetDir, "project_context", d.rel);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, d.body, "utf8");
    }
    const tomlLines = [`default_files = ["project_context/architecture.md"]`, ""];
    for (const d of docs.onDemand) {
      const abs = path.join(targetDir, "project_context", d.rel);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, d.body, "utf8");
      tomlLines.push("[[context]]");
      tomlLines.push(`path = ${JSON.stringify(`project_context/${d.rel}`)}`);
      tomlLines.push(`role = ${JSON.stringify(d.role)}`);
      tomlLines.push(`read_policy = "on-demand"`);
      if (d.routing) tomlLines.push(`routing = ${JSON.stringify(d.routing)}`);
      tomlLines.push(`summary = ${JSON.stringify(d.summary)}`);
      if (d.owns) {
        tomlLines.push(`owns = [${d.owns.map((o) => JSON.stringify(o)).join(", ")}]`);
      }
      tomlLines.push("");
    }
    writeFileSync(
      path.join(targetDir, "project_context", "context.toml"),
      tomlLines.join("\n"),
      "utf8",
    );
    execFileSync(process.execPath, [TY_CLI, "sync"], {
      cwd: targetDir,
      stdio: "ignore",
    });
  }

  execFileSync("git", ["init", "-q"], { cwd: targetDir });
  execFileSync("git", ["config", "core.autocrlf", "false"], { cwd: targetDir });
  execFileSync("git", ["config", "user.email", "bench@local.invalid"], { cwd: targetDir });
  execFileSync("git", ["config", "user.name", "Bench Runner"], { cwd: targetDir });
  writeFileSync(path.join(targetDir, ".gitignore"), "node_modules/\n", "utf8");
  execFileSync("git", ["add", "-A"], { cwd: targetDir });
  execFileSync("git", ["commit", "-q", "-m", "baseline"], { cwd: targetDir });
}
