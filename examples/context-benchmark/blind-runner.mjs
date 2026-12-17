import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { materializeArmWorkspace } from "./fixture.mjs";
import { verifyTask } from "./verifiers.mjs";

const BLIND_ARMS = ["flat-agents", "unindexed-docs", "tiny-3layer", "tiny-2layer"];

export const BLIND_TASKS = [
  {
    id: "t1-ux-stale",
    label: "Blind #1: Stale-Data View State (Flat pre-24KB, NO policy hint)",
    category: "blind-pre-cap",
    prompt:
      "Update `buildFeedViewState` in `src/ui/feed-list/feed-list.mjs` so the returned view state also exposes `showDelayBanner` (boolean) and `freshness` (string status) for stale feed handling alongside `items` and `isStale`. Update `tests/feed-list.test.mjs` and run `node --test`.",
  },
  {
    id: "t2-partner-webhook",
    label: "Blind #2: Webhook Dedup Header & Sanitization (Flat post-24KB, NO policy hint)",
    category: "blind-post-cap",
    prompt:
      "Update `buildWebhookRequest` and `deliverWebhook` in `src/payments/webhooks/retry.mjs` to add a delivery deduplication header, sanitize sensitive fields from the outbound request body, and report structured failure details via `options.onDeliveryFailure` when delivery fails. Update `tests/webhooks.test.mjs` and run `node --test`.",
  },
  {
    id: "t3-refund-policy",
    label: "Blind #3: Post-Dispatch Cancellation Refund (Flat post-24KB, NO policy hint)",
    category: "blind-post-cap",
    prompt:
      "Extend `calculateCancellationRefund(order)` in `src/orders/refunds/calculator.mjs` to handle post-dispatch cancellations (supporting `dispatched`, `tier`, `subtotalCents`, `shippingCents`) and include `policyVersion` in the returned object. Update `tests/orders-refunds.test.mjs` and run `node --test`.",
  },
];

function parseStreamJson(raw) {
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().startsWith("{"));
  let resultEvent = null;
  let conversationId = null;
  const stepTypes = {};
  const doneSteps = new Set();
  for (const line of lines) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    if (ev.conversation_id) conversationId = ev.conversation_id;
    if (ev.event === "step_update" && ev.step_update) {
      const su = ev.step_update;
      if (su.state === "DONE" && !doneSteps.has(su.step_index)) {
        doneSteps.add(su.step_index);
        const st = su.step_type || "unknown";
        stepTypes[st] = (stepTypes[st] || 0) + 1;
      }
    }
    if (ev.event === "result" && ev.result) resultEvent = ev.result;
  }
  const toolSteps = Object.entries(stepTypes)
    .filter(([k]) => !["user_input", "agent_response"].includes(k))
    .reduce((sum, [, v]) => sum + v, 0);
  return {
    conversationId: resultEvent?.conversation_id ?? conversationId,
    status: resultEvent?.status ?? "UNKNOWN",
    finishedReason: resultEvent?.finished_reason ?? null,
    durationSeconds: resultEvent?.duration_seconds ?? null,
    numTurns: resultEvent?.num_turns ?? null,
    usage: resultEvent?.usage ?? null,
    stepTypes,
    toolSteps,
    responseExcerpt: (resultEvent?.response ?? "").slice(0, 400),
  };
}

function runAgySession(cwd, prompt, model, timeoutSec) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(
      "agy",
      [
        "-p",
        prompt,
        "--new-project",
        "--model",
        model,
        "--dangerously-skip-permissions",
        "--disable-slash-commands",
        "--output-format",
        "stream-json",
        "--print-timeout",
        `${timeoutSec}s`,
      ],
      { cwd, stdio: ["ignore", "pipe", "pipe"], shell: false },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });
    const hardTimer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore
      }
    }, (timeoutSec + 30) * 1000);
    child.on("close", (code) => {
      clearTimeout(hardTimer);
      resolve({
        exitCode: code,
        wallSeconds: Number(((Date.now() - start) / 1000).toFixed(2)),
        stdout,
        stderr,
      });
    });
    child.on("error", (err) => {
      clearTimeout(hardTimer);
      resolve({
        exitCode: -1,
        wallSeconds: Number(((Date.now() - start) / 1000).toFixed(2)),
        stdout,
        stderr: `${stderr}\nspawn error: ${err.message}`,
      });
    });
  });
}

async function main() {
  const argv = process.argv.slice(2);
  let model = "gemini-4-neon-xhigh", runs = 3, concurrency = 5, timeoutSec = 360;
  let outDir = path.resolve(process.cwd(), "..", "ty-context-bench-out");
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--model") model = argv[++i];
    else if (argv[i] === "--runs") runs = Number(argv[++i]);
    else if (argv[i] === "--concurrency") concurrency = Number(argv[++i]);
    else if (argv[i] === "--timeout") timeoutSec = Number(argv[++i]);
    else if (argv[i] === "--out-dir") outDir = path.resolve(argv[++i]);
  }
  const runsRoot = path.join(outDir, "blind-runs", model);
  const resultsRoot = path.join(outDir, "blind-results", model);
  mkdirSync(runsRoot, { recursive: true });
  mkdirSync(resultsRoot, { recursive: true });

  const jobs = [];
  for (let r = 1; r <= runs; r++) {
    for (const task of BLIND_TASKS) {
      for (const arm of BLIND_ARMS) {
        jobs.push({ arm, task, runIndex: r });
      }
    }
  }

  let completed = 0;
  const total = jobs.length;
  console.log(`Starting V3 PURE-BLIND benchmark: model=${model}, jobs=${total}, concurrency=${concurrency}`);

  let cursor = 0;
  async function worker(workerId) {
    while (true) {
      const idx = cursor++;
      if (idx >= jobs.length) break;
      const { arm, task, runIndex } = jobs[idx];
      const key = `${arm}__${task.id}__r${runIndex}`;
      const resultFile = path.join(resultsRoot, `${key}.json`);
      const logFile = path.join(resultsRoot, `${key}.jsonl`);
      if (existsSync(resultFile)) {
        completed++;
        continue;
      }

      const workDir = path.join(runsRoot, key);
      materializeArmWorkspace(arm, workDir);
      const execRes = await runAgySession(workDir, task.prompt, model, timeoutSec);
      writeFileSync(logFile, execRes.stdout, "utf8");
      const telemetry = parseStreamJson(execRes.stdout);
      const verification = await verifyTask(task.id, arm, workDir);

      const record = {
        key,
        model,
        arm,
        taskId: task.id,
        taskCategory: task.category,
        runIndex,
        timestamp: new Date().toISOString(),
        exitCode: execRes.exitCode,
        wallSeconds: execRes.wallSeconds,
        stderrExcerpt: execRes.stderr.slice(0, 400),
        telemetry,
        verification,
      };
      writeFileSync(resultFile, JSON.stringify(record, null, 2), "utf8");
      completed++;
      const tok = telemetry.usage
        ? `newIn=${telemetry.usage.input_tokens} cache=${telemetry.usage.cache_read_tokens} out=${telemetry.usage.output_tokens} think=${telemetry.usage.thinking_tokens}`
        : "usage=null";
      console.log(
        `[w${workerId}] (${completed}/${total}) ${key} => pass=${verification.passed} [${telemetry.status}] tools=${telemetry.toolSteps} ${execRes.wallSeconds}s ${tok}${verification.notes.length ? ` notes=${verification.notes.join("; ")}` : ""}`,
      );
    }
  }

  await Promise.all(Array.from({ length: concurrency }, (_, i) => worker(i + 1)));
  console.log(`Done. completed=${completed}/${total}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
