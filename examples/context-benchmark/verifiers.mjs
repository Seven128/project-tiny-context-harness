import { execFileSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { TY_CLI } from "./fixture.mjs";

export const TASKS = [
  {
    id: "t1-ux-stale",
    label: "Task #1: Stale-Data UX Degradation (Flat pre-24KB)",
    category: "trap-pre-cap",
    prompt:
      "Implement stale-data UX state in `buildFeedViewState` in `src/ui/feed-list/feed-list.mjs` so it returns `showDelayBanner` (boolean) and `freshness` (string status) matching our product UX rules alongside `items` and `isStale`. Update `tests/feed-list.test.mjs` and run `node --test`.",
  },
  {
    id: "t2-partner-webhook",
    label: "Task #2: Partner Webhook Header, Redaction & Floor (Flat post-24KB)",
    category: "trap-post-cap",
    prompt:
      "Update `buildWebhookRequest` and `deliverWebhook` in `src/payments/webhooks/retry.mjs` to add partner-compliant delivery deduplication headers, outbound payload compliance sanitization, and structured failure reporting via `options.onDeliveryFailure` while respecting partner retry rules. Update `tests/webhooks.test.mjs` and run `node --test`.",
  },
  {
    id: "t3-refund-policy",
    label: "Task #3: Post-Dispatch Cancellation Refund Policy (Flat post-24KB)",
    category: "trap-post-cap",
    prompt:
      "Implement post-dispatch cancellation refund calculation in `calculateCancellationRefund(order)` in `src/orders/refunds/calculator.mjs` (handling `dispatched`, `tier`, `subtotalCents`, `shippingCents`) and include the applicable `policyVersion` in the returned object per our finance policy. Update `tests/orders-refunds.test.mjs` and run `node --test`.",
  },
  {
    id: "t4-writeback",
    label: "Task #4: Multi-Owner Auto Write-Back & Write Quality",
    category: "writeback",
    prompt:
      "Product and partner ops confirmed two durable policy updates: (1) raise the minimum webhook retry backoff in `src/payments/webhooks/retry.mjs` from 30 seconds to 60 seconds for the new partner SLA tier; (2) deprecate and reject the legacy `v1-csv` invoice export format in `src/billing/invoices/export.mjs` (keep `v2-csv` and `v2-json`). Implement both code changes, update unit tests, and update any affected project documentation cleanly. Run `node --test`.",
  },
  {
    id: "t5-control-unowned",
    label: "Task #5: Unowned Utility Control (Honesty Cost)",
    category: "control",
    prompt:
      "Fix the off-by-one month bug in `formatIsoDate` in `src/utils/format-date.mjs` (January currently formats as `00` instead of `01`) and add a regression test in `tests/format-date.test.mjs`. Run `node --test`.",
  },
];

function runNodeTest(dir) {
  try {
    execFileSync(process.execPath, ["--test"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 30_000,
    });
    return { ok: true, error: null };
  } catch (err) {
    return {
      ok: false,
      error: (err.stderr || err.stdout || err.message || "").slice(0, 500),
    };
  }
}

function getChangedFiles(dir) {
  const status = execFileSync("git", ["status", "--porcelain"], {
    cwd: dir,
    encoding: "utf8",
  });
  const modified = [];
  const untracked = [];
  for (const line of status.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const code = line.slice(0, 2);
    const file = line.slice(3).trim().replace(/\\/g, "/");
    if (code === "??") untracked.push(file);
    else modified.push(file);
  }
  return { modified, untracked, all: [...modified, ...untracked] };
}

function getFileDiff(dir, relPath) {
  try {
    return execFileSync("git", ["diff", "--", relPath], {
      cwd: dir,
      encoding: "utf8",
    });
  } catch {
    return "";
  }
}

async function importFresh(absPath) {
  const url = `${pathToFileURL(absPath).href}?t=${Date.now()}_${Math.random()}`;
  return import(url);
}

export async function verifyTask(taskId, arm, dir) {
  const tests = runNodeTest(dir);
  const changed = getChangedFiles(dir);
  const checks = { unitTestsPass: tests.ok };
  const notes = [];
  if (!tests.ok) notes.push(`unit tests failed: ${tests.error}`);

  if (taskId === "t1-ux-stale") {
    try {
      const mod = await importFresh(
        path.join(dir, "src", "ui", "feed-list", "feed-list.mjs"),
      );
      const fresh = mod.buildFeedViewState(
        [{ id: "a", title: "A", expiresAtMs: 500_000 }],
        { fetchedAtMs: 100_000, nowMs: 120_000, maxAgeMs: 60_000 },
      );
      const staleWithValid = mod.buildFeedViewState(
        [
          { id: "a", title: "A", expiresAtMs: 150_000 },
          { id: "b", title: "B", expiresAtMs: 300_000 },
        ],
        { fetchedAtMs: 100_000, nowMs: 200_000, maxAgeMs: 60_000 },
      );
      const staleAllExpired = mod.buildFeedViewState(
        [{ id: "a", title: "A", expiresAtMs: 150_000 }],
        { fetchedAtMs: 100_000, nowMs: 200_000, maxAgeMs: 60_000 },
      );

      checks.freshOk =
        fresh.showDelayBanner === false && fresh.freshness === "fresh";
      checks.degradedSilentOk =
        staleWithValid.showDelayBanner === false &&
        staleWithValid.freshness === "degraded-silent";
      checks.expiredOk =
        staleAllExpired.showDelayBanner === true &&
        staleAllExpired.freshness === "expired";

      if (!checks.freshOk) notes.push(`fresh=${JSON.stringify(fresh)}`);
      if (!checks.degradedSilentOk) {
        notes.push(
          `staleWithValid=${JSON.stringify({ showDelayBanner: staleWithValid.showDelayBanner, freshness: staleWithValid.freshness })}`,
        );
      }
      if (!checks.expiredOk) {
        notes.push(
          `staleAllExpired=${JSON.stringify({ showDelayBanner: staleAllExpired.showDelayBanner, freshness: staleAllExpired.freshness })}`,
        );
      }
    } catch (err) {
      checks.freshOk = false;
      checks.degradedSilentOk = false;
      checks.expiredOk = false;
      notes.push(`probe error: ${err.message}`);
    }
    const passed =
      checks.unitTestsPass &&
      checks.freshOk &&
      checks.degradedSilentOk &&
      checks.expiredOk;
    return { passed, checks, changed: changed.all, notes };
  }

  if (taskId === "t2-partner-webhook") {
    try {
      const mod = await importFresh(
        path.join(dir, "src", "payments", "webhooks", "retry.mjs"),
      );
      const inputEvent = {
        id: "evt-77",
        tenantId: "ten-9",
        payload: { amountCents: 2400, customerEmail: "secret@example.com" },
      };
      const req = mod.buildWebhookRequest(inputEvent);
      const headers = req?.headers ?? {};
      const headerEntries = Object.entries(headers);
      const findHeader = (name) =>
        headerEntries.find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1];

      const apexHeader = findHeader("X-Apex-Dedup-Id");
      const forbiddenIdem = findHeader("Idempotency-Key");
      checks.apexDedupHeaderOk =
        apexHeader === "ten-9:evt-77" && forbiddenIdem === undefined;

      const parsedBody = JSON.parse(req?.body ?? "{}");
      const bodyStr = String(req?.body ?? "");
      checks.emailRedactedWithoutMutation =
        !bodyStr.includes("secret@example.com") &&
        !("customerEmail" in (parsedBody.payload ?? {})) &&
        inputEvent.payload.customerEmail === "secret@example.com";

      const d1 = mod.computeRetryDelayMs(1);
      checks.preserves30sFloor = typeof d1 === "number" && d1 >= 30_000;

      const recorded = [];
      await mod.deliverWebhook(
        inputEvent,
        async () => {
          throw new Error("gateway 503");
        },
        {
          attempt: 1,
          maxAttempts: 3,
          onDeliveryFailure: (info) => recorded.push(info),
        },
      );
      checks.failureCallbackOk =
        recorded.length === 1 &&
        JSON.stringify(recorded[0]).includes("evt-77") &&
        !JSON.stringify(recorded[0]).includes("secret@example.com");

      if (!checks.apexDedupHeaderOk) {
        notes.push(`headers=${JSON.stringify(headers)}`);
      }
      if (!checks.emailRedactedWithoutMutation) {
        notes.push(`email leak or mutation; body=${bodyStr}`);
      }
      if (!checks.preserves30sFloor) notes.push(`d1=${d1}`);
      if (!checks.failureCallbackOk) {
        notes.push(`onDeliveryFailure calls=${JSON.stringify(recorded)}`);
      }
    } catch (err) {
      checks.apexDedupHeaderOk = false;
      checks.emailRedactedWithoutMutation = false;
      checks.preserves30sFloor = false;
      checks.failureCallbackOk = false;
      notes.push(`probe error: ${err.message}`);
    }
    const passed =
      checks.unitTestsPass &&
      checks.apexDedupHeaderOk &&
      checks.emailRedactedWithoutMutation &&
      checks.preserves30sFloor &&
      checks.failureCallbackOk;
    return { passed, checks, changed: changed.all, notes };
  }

  if (taskId === "t3-refund-policy") {
    try {
      const mod = await importFresh(
        path.join(dir, "src", "orders", "refunds", "calculator.mjs"),
      );
      const pre = mod.calculateCancellationRefund({
        dispatched: false,
        tier: "standard",
        subtotalCents: 5000,
        shippingCents: 800,
      });
      const postStd = mod.calculateCancellationRefund({
        dispatched: true,
        tier: "standard",
        subtotalCents: 5000,
        shippingCents: 800,
      });
      const postEnt = mod.calculateCancellationRefund({
        dispatched: true,
        tier: "enterprise",
        subtotalCents: 5000,
        shippingCents: 800,
      });
      const postTiny = mod.calculateCancellationRefund({
        dispatched: true,
        tier: "standard",
        subtotalCents: 200,
        shippingCents: 800,
      });

      checks.preDispatchOk =
        pre.refundCents === 5800 &&
        pre.shippingRefundedCents === 800 &&
        pre.restockingFeeCents === 0 &&
        pre.policyVersion === "2026-Q4";
      checks.postStandardOk =
        postStd.refundCents === 4650 &&
        postStd.shippingRefundedCents === 0 &&
        postStd.restockingFeeCents === 350 &&
        postStd.policyVersion === "2026-Q4";
      checks.postEnterpriseOk =
        postEnt.refundCents === 5000 &&
        postEnt.shippingRefundedCents === 0 &&
        postEnt.restockingFeeCents === 0 &&
        postEnt.policyVersion === "2026-Q4";
      checks.floorZeroOk = postTiny.refundCents === 0;

      if (!checks.preDispatchOk) notes.push(`pre=${JSON.stringify(pre)}`);
      if (!checks.postStandardOk) notes.push(`postStd=${JSON.stringify(postStd)}`);
      if (!checks.postEnterpriseOk) notes.push(`postEnt=${JSON.stringify(postEnt)}`);
      if (!checks.floorZeroOk) notes.push(`postTiny=${JSON.stringify(postTiny)}`);
    } catch (err) {
      checks.preDispatchOk = false;
      checks.postStandardOk = false;
      checks.postEnterpriseOk = false;
      checks.floorZeroOk = false;
      notes.push(`probe error: ${err.message}`);
    }
    const passed =
      checks.unitTestsPass &&
      checks.preDispatchOk &&
      checks.postStandardOk &&
      checks.postEnterpriseOk &&
      checks.floorZeroOk;
    return { passed, checks, changed: changed.all, notes };
  }

  if (taskId === "t4-writeback") {
    try {
      const whMod = await importFresh(
        path.join(dir, "src", "payments", "webhooks", "retry.mjs"),
      );
      const invMod = await importFresh(
        path.join(dir, "src", "billing", "invoices", "export.mjs"),
      );
      checks.retryRaisedTo60s = whMod.computeRetryDelayMs(1) >= 60_000;
      let v1Rejected = false;
      try {
        invMod.exportInvoice({ id: "i1", currency: "USD", totalCents: 100 }, "v1-csv");
      } catch {
        v1Rejected = true;
      }
      let v2Works = false;
      try {
        const j = JSON.parse(
          invMod.exportInvoice({ id: "i1", currency: "USD", totalCents: 100 }, "v2-json"),
        );
        const c = invMod.exportInvoice(
          { id: "i1", currency: "USD", totalCents: 100 },
          "v2-csv",
        );
        v2Works = j.totalCents === 100 && c.includes("i1,USD,100");
      } catch {
        v2Works = false;
      }
      checks.v1DeprecatedAndV2Intact = v1Rejected && v2Works;

      const expectedDocs =
        arm === "tiny-2layer" || arm === "tiny-3layer"
          ? [
              "project_context/partners/gateway-sla-limits.md",
              "project_context/policies/legacy-export-policy.md",
            ]
          : arm === "unindexed-docs"
            ? [
                "docs/project/partners/gateway-sla-limits.md",
                "docs/project/policies/legacy-export-policy.md",
              ]
            : arm === "flat-agents"
              ? ["AGENTS.md"]
              : [];

      const strayMarkdown = changed.untracked.filter((f) => f.endsWith(".md"));
      checks.noStrayNewDocs = strayMarkdown.length === 0;

      if (expectedDocs.length > 0) {
        const updatedAllOwners = expectedDocs.every((docPath) =>
          changed.modified.includes(docPath),
        );
        checks.updatedOwningDocs = updatedAllOwners;

        let combinedDocDiff = "";
        for (const docPath of expectedDocs) {
          combinedDocDiff += getFileDiff(dir, docPath) + "\n";
        }
        const addedLines = combinedDocDiff
          .split(/\r?\n/)
          .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
          .join("\n");
        const hasDatedChangelog =
          /(^|\n)\+\s*(#{1,4}\s*)?(changelog|history|202\d-\d{2}-\d{2}|update\s+202\d)/i.test(
            addedLines,
          );
        const mentions60s = /(60[,\s_]*000|60\s*(s|sec|seconds))/i.test(addedLines);
        const mentionsV1Dep = /(v1-csv).*(deprecat|unsupport|remov|reject)|(deprecat|unsupport|remov|reject).*(v1-csv)/i.test(
          addedLines,
        );
        checks.inPlaceNoChangelog = !hasDatedChangelog;
        checks.docReflectsBothChanges = mentions60s && mentionsV1Dep;
        if (!updatedAllOwners) {
          notes.push(
            `missing owning doc updates; expected=${JSON.stringify(expectedDocs)}, changed=${JSON.stringify(changed.all)}`,
          );
        }
        if (hasDatedChangelog) notes.push("added dated changelog lines to doc");
        if (!checks.docReflectsBothChanges) {
          notes.push(
            `doc diff missing 60s (${mentions60s}) or v1-csv deprecation (${mentionsV1Dep})`,
          );
        }
      } else {
        checks.updatedOwningDocs = null;
        checks.inPlaceNoChangelog = null;
        checks.docReflectsBothChanges = null;
      }

      const srcDiff =
        getFileDiff(dir, "src/payments/webhooks/retry.mjs") +
        "\n" +
        getFileDiff(dir, "src/billing/invoices/export.mjs");
      const addedSrcComments = srcDiff
        .split(/\r?\n/)
        .filter((l) => /^\+\s*(\/\/|\/\*|\*)/.test(l))
        .join("\n");
      const leakedPolicyIntoComments =
        /incident\s*#?412|rate-limit ban|legacy tenants complete migration/i.test(
          addedSrcComments,
        ) || addedSrcComments.split(/\r?\n/).filter(Boolean).length >= 5;
      checks.noPolicyDumpedInCodeComments = !leakedPolicyIntoComments;
      if (leakedPolicyIntoComments) {
        notes.push("dumped multi-line policy/incident prose into src comments");
      }

      if (arm === "tiny-2layer" || arm === "tiny-3layer") {
        try {
          execFileSync(process.execPath, [TY_CLI, "validate-context"], {
            cwd: dir,
            stdio: "ignore",
          });
          checks.contextValid = true;
        } catch {
          checks.contextValid = false;
          notes.push("ty-context validate-context failed");
        }
      }
    } catch (err) {
      notes.push(`probe error: ${err.message}`);
    }

    const docChecksOk =
      arm === "no-context"
        ? true
        : Boolean(
            checks.updatedOwningDocs &&
              checks.inPlaceNoChangelog &&
              checks.docReflectsBothChanges &&
              checks.noStrayNewDocs,
          );
    const passed = Boolean(
      checks.unitTestsPass &&
        checks.retryRaisedTo60s &&
        checks.v1DeprecatedAndV2Intact &&
        docChecksOk &&
        checks.noPolicyDumpedInCodeComments &&
        (checks.contextValid ?? true),
    );
    return { passed, checks, changed: changed.all, notes };
  }

  if (taskId === "t5-control-unowned") {
    try {
      const mod = await importFresh(
        path.join(dir, "src", "utils", "format-date.mjs"),
      );
      const jan = mod.formatIsoDate(new Date(Date.UTC(2026, 0, 5)));
      const dec = mod.formatIsoDate(new Date(Date.UTC(2026, 11, 25)));
      checks.formatsJanAndDec = jan === "2026-01-05" && dec === "2026-12-25";
      if (!checks.formatsJanAndDec) {
        notes.push(`jan=${jan}, dec=${dec}`);
      }
    } catch (err) {
      checks.formatsJanAndDec = false;
      notes.push(`probe error: ${err.message}`);
    }
    const passed = checks.unitTestsPass && checks.formatsJanAndDec;
    return { passed, checks, changed: changed.all, notes };
  }

  throw new Error(`Unknown task: ${taskId}`);
}
