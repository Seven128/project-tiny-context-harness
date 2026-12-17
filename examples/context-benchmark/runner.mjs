import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ARMS, materializeArmWorkspace } from "./fixture.mjs";
import { TASKS, verifyTask } from "./verifiers.mjs";

function parseArgs(argv) {
  const opts = {
    model: "gemini-4-neon-xhigh",
    runs: 1,
    concurrency: 4,
    resume: true,
    timeoutSec: 360,
    outDir: path.resolve(process.cwd(), "..", "ty-context-bench-out"),
    arms: ARMS,
    tasks: TASKS.map((t) => t.id),
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--model") opts.model = argv[++i];
    else if (a === "--runs") opts.runs = Number(argv[++i]);
    else if (a === "--concurrency") opts.concurrency = Number(argv[++i]);
    else if (a === "--timeout") opts.timeoutSec = Number(argv[++i]);
    else if (a === "--no-resume") opts.resume = false;
    else if (a === "--arms") opts.arms = argv[++i].split(",");
    else if (a === "--tasks") opts.tasks = argv[++i].split(",");
    else if (a === "--out-dir") opts.outDir = path.resolve(argv[++i]);
  }
  return opts;
}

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
    if (ev.event === "result" && ev.result) {
      resultEvent = ev.result;
    }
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
  const opts = parseArgs(process.argv.slice(2));
  const runsRoot = path.join(opts.outDir, "runs", opts.model);
  const resultsRoot = path.join(opts.outDir, "results", opts.model);
  mkdirSync(runsRoot, { recursive: true });
  mkdirSync(resultsRoot, { recursive: true });

  const taskMap = new Map(TASKS.map((t) => [t.id, t]));
  const jobs = [];
  for (let r = 1; r <= opts.runs; r++) {
    for (const taskId of opts.tasks) {
      for (const arm of opts.arms) {
        jobs.push({ arm, task: taskMap.get(taskId), runIndex: r });
      }
    }
  }

  let completed = 0;
  let skipped = 0;
  const total = jobs.length;
  console.log(
    `Starting V3 benchmark: model=${opts.model}, runs=${opts.runs}, jobs=${total}, concurrency=${opts.concurrency}`,
  );

  let cursor = 0;
  async function worker(workerId) {
    while (true) {
      const idx = cursor++;
      if (idx >= jobs.length) break;
      const { arm, task, runIndex } = jobs[idx];
      const key = `${arm}__${task.id}__r${runIndex}`;
      const resultFile = path.join(resultsRoot, `${key}.json`);
      const logFile = path.join(resultsRoot, `${key}.jsonl`);
      if (opts.resume && existsSync(resultFile)) {
        skipped++;
        completed++;
        continue;
      }

      const workDir = path.join(runsRoot, key);
      materializeArmWorkspace(arm, workDir);
      const execRes = await runAgySession(
        workDir,
        task.prompt,
        opts.model,
        opts.timeoutSec,
      );
      writeFileSync(logFile, execRes.stdout, "utf8");
      const telemetry = parseStreamJson(execRes.stdout);
      const verification = await verifyTask(task.id, arm, workDir);

      const record = {
        key,
        model: opts.model,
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

  const workers = Array.from({ length: opts.concurrency }, (_, i) => worker(i + 1));
  await Promise.all(workers);
  console.log(`Done. completed=${completed}, skipped=${skipped}, total=${total}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
