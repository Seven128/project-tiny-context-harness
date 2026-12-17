import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ARMS } from "./fixture.mjs";
import { TASKS } from "./verifiers.mjs";

const resultsDir = process.argv[2];
if (!resultsDir) { console.error("Usage: node summarize.mjs <results-dir>"); process.exit(1); }
const model = path.basename(resultsDir);
const files = readdirSync(resultsDir).filter((f) => f.endsWith(".json"));
const records = files.map((f) => JSON.parse(readFileSync(path.join(resultsDir, f), "utf8")));

function mean(arr) {
  const nums = arr.filter((v) => typeof v === "number" && !Number.isNaN(v));
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}
function fmt(n, d = 0) {
  return n === null || n === undefined ? "—" : n.toFixed(d);
}

console.log(`\n=== V3 Formal Benchmark Summary (${model}, ${records.length} trials) ===`);
console.log(`(agy JSON: newIn = input_tokens [non-cached], cache = cache_read_tokens, out = output_tokens [includes thinking])\n`);

for (const task of TASKS) {
  console.log(`## ${task.label} (${task.id})`);
  for (const arm of ARMS) {
    const sub = records.filter((r) => r.taskId === task.id && r.arm === arm);
    if (sub.length === 0) continue;
    const pass = sub.filter((r) => r.verification.passed).length;
    const errs = sub.filter((r) => r.telemetry.status !== "SUCCESS").length;
    const okSub = sub.filter((r) => r.telemetry.status === "SUCCESS");
    const avgNewIn = mean(okSub.map((r) => r.telemetry.usage?.input_tokens));
    const avgCache = mean(okSub.map((r) => r.telemetry.usage?.cache_read_tokens));
    const avgOut = mean(okSub.map((r) => r.telemetry.usage?.output_tokens));
    const avgThink = mean(okSub.map((r) => r.telemetry.usage?.thinking_tokens));
    const avgTools = mean(okSub.map((r) => r.telemetry.toolSteps));
    const avgWall = mean(okSub.map((r) => r.wallSeconds));
    const failNotes = sub
      .filter((r) => !r.verification.passed)
      .map((r) => `r${r.runIndex}: ${r.verification.notes.join(" | ") || r.telemetry.status}`)
      .join(" ; ");
    console.log(
      `  ${arm.padEnd(15)} pass=${pass}/${sub.length}${errs ? ` (err=${errs})` : "        "}  tools=${fmt(avgTools, 1).padStart(4)}  wall=${fmt(avgWall, 1).padStart(5)}s  newIn=${fmt(avgNewIn).padStart(6)}  cache=${fmt(avgCache).padStart(7)}  out=${fmt(avgOut).padStart(5)} (think=${fmt(avgThink).padStart(5)})${failNotes ? `  FAIL=[${failNotes}]` : ""}`,
    );
  }
  console.log("");
}

console.log("## Overall by Arm");
for (const arm of ARMS) {
  const sub = records.filter((r) => r.arm === arm);
  if (sub.length === 0) continue;
  const trapsPre = sub.filter((r) => r.taskCategory === "trap-pre-cap");
  const trapsPost = sub.filter((r) => r.taskCategory === "trap-post-cap");
  const wb = sub.filter((r) => r.taskCategory === "writeback");
  const ctrl = sub.filter((r) => r.taskCategory === "control");
  const okSub = sub.filter((r) => r.telemetry.status === "SUCCESS");
  const avgNewIn = mean(okSub.map((r) => r.telemetry.usage?.input_tokens));
  const avgCache = mean(okSub.map((r) => r.telemetry.usage?.cache_read_tokens));
  const avgOut = mean(okSub.map((r) => r.telemetry.usage?.output_tokens));
  const avgTools = mean(okSub.map((r) => r.telemetry.toolSteps));
  const avgWall = mean(okSub.map((r) => r.wallSeconds));
  const p = (arr) => `${arr.filter((r) => r.verification.passed).length}/${arr.length}`;
  console.log(
    `  ${arm.padEnd(15)} ALL=${p(sub)} | preCap=${p(trapsPre)} | postCap=${p(trapsPost)} | writeback=${p(wb)} | ctrl=${p(ctrl)} | avgTools=${fmt(avgTools, 1)} | avgWall=${fmt(avgWall, 1)}s | avgNewIn=${fmt(avgNewIn)} | avgCache=${fmt(avgCache)} | avgOut=${fmt(avgOut)}`,
  );
}
