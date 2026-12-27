import assert from "node:assert/strict";
import {mkdir,mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";
import {runInit} from "../../packages/ty-context/dist/lib/init.js";
import {runDoctor} from "../../packages/ty-context/dist/lib/doctor.js";
import {runSync} from "../../packages/ty-context/dist/lib/sync-engine.js";
import {runValidator} from "../../packages/ty-context/dist/lib/validators.js";
const cli=fileURLToPath(new URL("../../packages/ty-context/dist/cli.js",import.meta.url));
test("doctor soft footprint advisories are nonblocking even under --strict while heavy startup warnings fail --strict",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});await writeFile(path.join(root,"project_context/global.md"),"Durable information.\n".repeat(100));
 const report=await runDoctor(root,{context_file_soft_budget_bytes:10,context_total_soft_budget_bytes:50});
 assert.deepEqual(report.errors,[]);
 assert.deepEqual(report.warnings,[]);
 assert.match(report.info.join("\n"),/est\. tokens/);
 assert.match(report.advisories.join("\n"),/default Context file project_context\/global\.md/);
 assert.match(report.advisories.join("\n"),/total default Context size/);
 const softArgs=[cli,"doctor","--context-file-soft-budget","10","--context-total-soft-budget","50"];
 const softRun=spawnSync(process.execPath,softArgs,{cwd:root,encoding:"utf8",windowsHide:true});
 assert.equal(softRun.status,0,softRun.stderr);
 assert.match(softRun.stdout,/advisory: Soft footprint advisory/);
 assert.equal(spawnSync(process.execPath,[...softArgs,"--strict"],{cwd:root,windowsHide:true}).status,0);
 const warnArgs=[cli,"doctor","--context-total-soft-budget","50","--context-total-warning-budget","100"];
 assert.equal(spawnSync(process.execPath,warnArgs,{cwd:root,windowsHide:true}).status,0);
 assert.equal(spawnSync(process.execPath,[...warnArgs,"--strict"],{cwd:root,windowsHide:true}).status,1);
 assert.notEqual(spawnSync(process.execPath,[cli,"doctor","--max-line-length","20"],{cwd:root,windowsHide:true}).status,0);
});
test("doctor governs default startup by total budget (16KB advisory / 24KB warning) without a 6KB single-file cap and warns at 45KB read window",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-budgets-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});
 // 1. Single global.md at 9 KB (> old 6 KB cap, well within 16 KB total) stays completely clean.
 await writeFile(path.join(root,"project_context/global.md"),"g".repeat(9_000));
 const singleGlobal=await runDoctor(root);
 assert.deepEqual(singleGlobal.errors,[]);
 assert.deepEqual(singleGlobal.warnings,[]);
 assert.deepEqual(singleGlobal.advisories,[]);

 // 2. Default total between 16 KB and 24 KB emits a nonblocking advisory (0 warnings).
 await writeFile(path.join(root,"project_context/a.md"),"x".repeat(8_500));
 await writeFile(path.join(root,"project_context/context.toml"),`default_files = ["project_context/a.md"]

[[context]]
path = "project_context/a.md"
role = "architecture"
read_policy = "default"
`);
 const softTotal=await runDoctor(root);
 assert.deepEqual(softTotal.errors,[]);
 assert.deepEqual(softTotal.warnings,[]);
 assert.match(softTotal.advisories.join("\n"),/Soft footprint advisory — total default Context size.*global\.md/);
 assert.equal(spawnSync(process.execPath,[cli,"doctor","--strict"],{cwd:root,windowsHide:true}).status,0);

 // 3. Default total above 24 KB escalates to a warning (failing --strict).
 await writeFile(path.join(root,"project_context/b.md"),"y".repeat(8_500));
 await writeFile(path.join(root,"project_context/context.toml"),`default_files = ["project_context/a.md", "project_context/b.md"]

[[context]]
path = "project_context/a.md"
role = "architecture"
read_policy = "default"

[[context]]
path = "project_context/b.md"
role = "domain"
read_policy = "default"
`);
 const heavyTotal=await runDoctor(root);
 assert.deepEqual(heavyTotal.errors,[]);
 assert.match(heavyTotal.warnings.join("\n"),/Review heavy total default Context footprint:.*without horizontally splitting default files like global\.md/);
 assert.equal(spawnSync(process.execPath,[cli,"doctor","--strict"],{cwd:root,windowsHide:true}).status,1);

 // 4. A single default file >= 45 KB triggers the single-read window truncation warning.
 await rm(path.join(root,"project_context/a.md"));
 await rm(path.join(root,"project_context/b.md"));
 await writeFile(path.join(root,"project_context/global.md"),"g".repeat(48_000));
 await writeFile(path.join(root,"project_context/context.toml"),"# default only global.md\n");
 const hugeDefault=await runDoctor(root);
 assert.match(hugeDefault.warnings.join("\n"),/Review oversized default Context \(exceeds typical single-read window of 46080 bytes/);
});

test("doctor surfaces on-demand bloat, aggregate match hotspots, unowned constraint roles, catch-all owns, and --json without breaking validate-context",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-ondemand-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});
 await mkdir(path.join(root,"project_context","modules"),{recursive:true});
 // 1. Exceeds 45KB single-read window (> 46,080 bytes)
 await writeFile(path.join(root,"project_context/modules/huge-sky.md"),"# Sky\n"+"s".repeat(48_000)+"\n");
 // 2. Two medium files (18KB + 18KB = 36KB > 32KB match budget) that overlap on src/billing/**
 await writeFile(path.join(root,"project_context/modules/billing-ui.md"),"# Billing UI\n"+"b".repeat(18_500)+"\n");
 await writeFile(path.join(root,"project_context/modules/billing-perf.md"),"# Billing Perf\n"+"p".repeat(18_500)+"\n");
 // 3. Floating constraint node without owns (should warn)
 await writeFile(path.join(root,"project_context/modules/floating-arch.md"),"# Floating Architecture\nNo owns declared.\n");
 // 4. Operational nodes without owns (verification / deployment: info count only, NO warning)
 await writeFile(path.join(root,"project_context/modules/verify-runbook.md"),"# Verification Runbook\n");
 await writeFile(path.join(root,"project_context/modules/deploy-runbook.md"),"# Deployment Runbook\n");
 // 5. Archive node without owns (ignored)
 await writeFile(path.join(root,"project_context/modules/legacy-archive.md"),"# Archive\n");
 // 6. Catch-all owns node (should warn)
 await writeFile(path.join(root,"project_context/modules/catch-all.md"),"# Catch All\n");
 // 7. Single-file medium node (> 24KB, < 45KB) that matches alone -> soft advisory only (not warning)
 await writeFile(path.join(root,"project_context/modules/medium-solo.md"),"# Solo\n"+"m".repeat(26_000)+"\n");
 // 8. Topic-only medium node (> 24KB, < 45KB) -> soft advisory guiding sub-topic split (not owns split)
 await writeFile(path.join(root,"project_context/modules/product-profile.md"),"# Product Profile\n"+"t".repeat(26_000)+"\n");

 await writeFile(path.join(root,"project_context/context.toml"),`[[context]]
path = "project_context/modules/huge-sky.md"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/sky/**"]

[[context]]
path = "project_context/modules/billing-ui.md"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/billing/**"]

[[context]]
path = "project_context/modules/billing-perf.md"
role = "foundation"
read_policy = "on-demand"
owns = ["src/billing/**"]

[[context]]
path = "project_context/modules/floating-arch.md"
role = "architecture"
read_policy = "on-demand"
triggers = ["perf"]

[[context]]
path = "project_context/modules/verify-runbook.md"
role = "verification"
read_policy = "on-demand"
triggers = ["verify"]

[[context]]
path = "project_context/modules/deploy-runbook.md"
role = "deployment"
read_policy = "on-demand"
triggers = ["deploy"]

[[context]]
path = "project_context/modules/legacy-archive.md"
role = "archive"
read_policy = "on-demand"

[[context]]
path = "project_context/modules/catch-all.md"
role = "contract"
read_policy = "on-demand"
owns = ["**"]

[[context]]
path = "project_context/modules/medium-solo.md"
role = "domain"
read_policy = "on-demand"
owns = ["src/solo/**"]

[[context]]
path = "project_context/modules/product-profile.md"
role = "domain"
read_policy = "on-demand"
routing = "topic-only"
summary = "Product goal, scope, and design principles"
`);

 // validate-context remains completely unaffected (zero hard errors).
 const validation=await runValidator(root,"validate-context");
 assert.deepEqual(validation.errors,[]);

 const report=await runDoctor(root);
 assert.deepEqual(report.errors,[]);
  assert.ok(report.on_demand_summary);
  assert.equal(report.on_demand_summary.file_count,9);
  assert.equal(report.on_demand_summary.archived_count,1);
  assert.equal(report.on_demand_summary.topic_only_count,1);
  assert.equal(report.on_demand_summary.largest_file?.path,"project_context/modules/huge-sky.md");
  assert.equal(report.on_demand_summary.unowned_operational_count,2);
  assert.deepEqual(report.on_demand_summary.unowned_constraint_nodes,[{path:"project_context/modules/floating-arch.md",role:"architecture"}]);
  assert.deepEqual(report.on_demand_summary.catch_all_owns,[{path:"project_context/modules/catch-all.md",patterns:["**"]}]);

  const infoText=report.info.join("\n");
  assert.match(infoText,/On-demand files: 9;/);
  assert.match(infoText,/largest: project_context\/modules\/huge-sky\.md/);
  assert.match(infoText,/verification\/deployment nodes without owns: 2/);
  assert.match(infoText,/topic-only nodes: 1/);
  assert.match(infoText,/archived: 1/);

  const advisoryText=report.advisories.join("\n");
  assert.match(advisoryText,/Soft footprint advisory — oversized on-demand Context project_context\/modules\/medium-solo\.md.*split by narrower owns.*prefer staying above a soft budget over shortening or paraphrasing live rules/);
  assert.match(advisoryText,/Soft footprint advisory — oversized on-demand Context project_context\/modules\/product-profile\.md.*split by independent sub-topic.*prefer staying above a soft budget over shortening or paraphrasing live rules/);
  assert.match(advisoryText,/Soft footprint advisory — combined Context matched by src\/billing\/\*\*.*billing-perf\.md \(\d+ B\).*rather than compressing smaller shared files/);

  const warningText=report.warnings.join("\n");
  assert.match(warningText,/exceeds typical single-read window of 46080 bytes.*code-readable restatements.*never compress into shorthand or move Context into code comments/);
  assert.match(warningText,/exceeds typical single-read window of 46080 bytes.*verify the destination owner preserves every constraint before removing suspected duplicates.*huge-sky\.md/);
  assert.doesNotMatch(warningText,/Review oversized.*medium-solo\.md/);
  assert.doesNotMatch(warningText,/Review oversized.*product-profile\.md/);
  assert.doesNotMatch(warningText,/combined Context matched by src\/billing/);
  assert.match(warningText,/Review on-demand architecture Context with no owns patterns.*floating-arch\.md/);
  assert.match(warningText,/Review catch-all owns pattern on on-demand Context \(\*\*\).*catch-all\.md/);
  assert.doesNotMatch(warningText,/verify-runbook\.md/);
  assert.doesNotMatch(warningText,/deploy-runbook\.md/);
  assert.doesNotMatch(warningText,/legacy-archive\.md/);

  // CLI --json returns structured output including advisories, exits 0 non-strict and 1 under --strict (due to real warnings).
  const jsonRun=spawnSync(process.execPath,[cli,"doctor","--json"],{cwd:root,encoding:"utf8",windowsHide:true});
  assert.equal(jsonRun.status,0,jsonRun.stderr);
  const parsed=JSON.parse(jsonRun.stdout);
  assert.equal(parsed.on_demand_summary.file_count,9);
  assert.equal(parsed.on_demand_summary.archived_count,1);
  assert.equal(parsed.on_demand_summary.oversized_files.length,3);
  assert.ok(parsed.advisories.length>=3);
  assert.ok(parsed.on_demand_summary.oversized_match_sets.some((entry)=>entry.representative_pattern==="src/billing/**" && entry.matched_files.length===3));

 const strictJsonRun=spawnSync(process.execPath,[cli,"doctor","--json","--strict"],{cwd:root,encoding:"utf8",windowsHide:true});
 assert.equal(strictJsonRun.status,1);

 // Custom budget flags suppress or trigger advisories cleanly.
 const relaxed=spawnSync(process.execPath,[cli,"doctor","--json","--on-demand-file-soft-budget","60000","--context-match-soft-budget","100000"],{cwd:root,encoding:"utf8",windowsHide:true});
 assert.equal(relaxed.status,0,relaxed.stderr);
 const relaxedParsed=JSON.parse(relaxed.stdout);
 assert.equal(relaxedParsed.on_demand_summary.oversized_files.length,0);
 assert.equal(relaxedParsed.on_demand_summary.oversized_match_sets.length,0);
 assert.deepEqual(relaxedParsed.advisories,[]);
});

test("doctor --strict passes when only soft on-demand and match-set advisories are present (no real hazards)",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-soft-strict-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});
 await mkdir(path.join(root,"src","billing"),{recursive:true});
 await mkdir(path.join(root,"project_context","modules"),{recursive:true});
 await writeFile(path.join(root,"project_context/global.md"),"g".repeat(7_000));
 await writeFile(path.join(root,"project_context/modules/product-profile.md"),"# Profile\n"+"p".repeat(26_000)+"\n");
 await writeFile(path.join(root,"project_context/modules/billing-a.md"),"# Billing A\n"+"a".repeat(18_000)+"\n");
 await writeFile(path.join(root,"project_context/modules/billing-b.md"),"# Billing B\n"+"b".repeat(18_000)+"\n");
 await writeFile(path.join(root,"project_context/context.toml"),`[[context]]
path = "project_context/modules/product-profile.md"
role = "domain"
read_policy = "on-demand"
routing = "topic-only"
summary = "Product goal and scope"

[[context]]
path = "project_context/modules/billing-a.md"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/billing/**"]
summary = "Billing UI"

[[context]]
path = "project_context/modules/billing-b.md"
role = "contract"
read_policy = "on-demand"
owns = ["src/billing/**"]
summary = "Billing API"
`);
 await runSync(root);
 const report=await runDoctor(root);
 assert.deepEqual(report.errors,[]);
 assert.deepEqual(report.warnings,[]);
 assert.equal(report.advisories.length,2);
 const strictRun=spawnSync(process.execPath,[cli,"doctor","--strict"],{cwd:root,encoding:"utf8",windowsHide:true});
 assert.equal(strictRun.status,0,strictRun.stderr);
 assert.match(strictRun.stdout,/advisory: Soft footprint advisory/);
});

test("schema-5 repo upgrades cleanly via upgrade --check (sync-only) and sync refreshes AGENTS.md managed block losslessly",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-v5-sync-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});
 const agentsPath=path.join(root,"AGENTS.md");
 await writeFile(agentsPath,"# Custom Project Rules\n\nKeep user prose intact.\n\n<!-- ty-context:managed:begin -->\n# Old managed block\n<!-- ty-context:managed:end -->\n");

 const checkRun=spawnSync(process.execPath,[cli,"upgrade","--check","--json"],{cwd:root,encoding:"utf8",windowsHide:true});
 assert.equal(checkRun.status,0,checkRun.stderr);
 assert.equal(JSON.parse(checkRun.stdout).mode,"sync-only");

 const synced=await runSync(root);
 assert.deepEqual(synced.changed,["AGENTS.md"]);
 assert.deepEqual(synced.blocked,[]);
 const updated=await readFile(agentsPath,"utf8");
 assert.match(updated,/Keep user prose intact\./);
 assert.match(updated,/Before changing shared code, public interfaces, schemas\/config fields, CLI flags, or file paths, trace callers, consumers, and affected Context owners/);
 assert.match(updated,/bound blast radius—keep edits scoped and preserve existing compatibility unless breaking changes are explicitly authorized/);
 assert.match(updated,/proactively deleting statements that are superseded, meet their deletion condition, describe removed features\/traps, or are now enforced in executable code/);
 assert.match(updated,/rewriting retired notes as history, or appending dated changelogs/);
 assert.match(updated,/When an entire Context file has no remaining live durable facts, delete the file, remove its `context\.toml` entry and incoming links, and sync `AGENTS\.md`/);
 assert.match(updated,/Before deleting, verify in code and current facts that the premise is truly gone—still-relevant rejected alternatives and live traps are not stale history, and keep rather than guess when uncertain/);
 assert.match(updated,/self-contained prose for a zero-context fresh session/);
 assert.match(updated,/never compress into cryptic shorthand/);
 assert.match(updated,/shorten or paraphrase live rules, or trim unrelated small files just to clear a soft byte budget/);
 assert.match(updated,/prefer staying above a soft target over losing live facts/);
 assert.match(updated,/verify the destination owner preserves every constraint before removing a suspected duplicate/);
 assert.match(updated,/never splitting default files like `global\.md` horizontally/);
 assert.match(updated,/independent sub-topic for `topic-only` docs/);
 assert.match(updated,/For code-related facts, record only what reading the code cannot show/);
 assert.match(updated,/skipping a cache after a stale-read bug/);
 assert.match(updated,/soft-target vs\. hard-cap intent/);
 assert.match(updated,/never narrating code flows, symbol\/flag lists, or copying code\/design values/);
 assert.match(updated,/Prefer enforcing mechanical invariants in code/);
 assert.match(updated,/deleting any prose once code-enforced/);
 assert.match(updated,/never turn or move durable Context into code comments/);
 assert.match(updated,/owns`-anchored module, runtime-host, or shared-contract owner/);
 assert.match(updated,/reassessment\/deletion condition/);
 assert.doesNotMatch(updated,/local comment/);
 const globalMd=await readFile(path.join(root,"project_context/global.md"),"utf8");
 assert.match(globalMd,/reading the code cannot show/);
 assert.match(globalMd,/without turning Context into code comments/);
 assert.deepEqual((await runSync(root)).changed,[]);
});

test("doctor isolates archive nodes, supports routing = topic-only, detects shared hotspot ancestors, stale owns, and internal Markdown links/anchors",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-v016-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});
 await mkdir(path.join(root,"project_context","areas","main"),{recursive:true});
 await mkdir(path.join(root,"src","app","alpha"),{recursive:true});
 await mkdir(path.join(root,"src","app","beta"),{recursive:true});
 await writeFile(path.join(root,"src","app","weather-v1.ts"),"export const ok = true;\n");

 // Shared parent + two child modules producing 2 distinct >32KB match sets
 await writeFile(path.join(root,"project_context/areas/main.md"),"# Main Area\n"+"m".repeat(14_000)+"\n");
 await writeFile(path.join(root,"project_context/areas/main/alpha.md"),`# Alpha Module

## Shared Rules
See [Beta](./beta.md#中文-标题-rules), [HTML Anchor](./beta.md#custom-id), [Dup](./beta.md#notes-1), [Line](./beta.md#L1-L2), and [Same File](#shared-rules).
Also ignore code links \`[fake](./missing-in-code.md#nope)\` and external [repo](../../../README.md).
Broken file: [gone](./missing.md#x)
Broken cross anchor: [bad](./beta.md#does-not-exist)
Broken self anchor: [bad-self](#nonexistent-heading)

\`\`\`md
[ignored-in-fence](./also-missing.md#ignored)
\`\`\`

${"a".repeat(20_000)}
`);
 await writeFile(path.join(root,"project_context/areas/main/beta.md"),`# Beta Module

## 中文 标题 & Rules
<a id="custom-id"></a>

### Notes
First notes.

### Notes
Second notes.

${"b".repeat(20_000)}
`);
 // Repo-wide topic-only doc (must NOT trigger unowned_constraint_nodes)
 await writeFile(path.join(root,"project_context/architecture.md"),"# Repo Architecture\nCross-cutting overview.\n");
 // Oversized 40KB archive doc with residual owns and broken links (must NOT count as oversized or broken links, MUST flag archive_with_owns)
 await writeFile(path.join(root,"project_context/areas/main/old-archive.md"),`# Old Archive\n[dead-link](./gone-forever.md#nope)\n${"z".repeat(40_000)}\n`);

 await writeFile(path.join(root,"project_context/context.toml"),`[[areas]]
id = "main"
root = "."
context = "project_context/areas/main.md"
kind = "app"
default = false
summary = "Cross-workspace root area"

[[context]]
path = "project_context/architecture.md"
role = "architecture"
read_policy = "on-demand"
routing = "topic-only"
summary = "System boundaries and cross-workspace map"

[[context]]
path = "project_context/areas/main/alpha.md"
role = "subdomain"
read_policy = "on-demand"
summary = "Alpha module"
owns = ["src/app/alpha/**", "src/app/weather-*", "src/deleted-dir/**"]

[[context]]
path = "project_context/areas/main/beta.md"
role = "subdomain"
read_policy = "on-demand"
summary = "Beta module"
owns = ["src/app/beta/**"]

[[context]]
path = "project_context/areas/main/old-archive.md"
role = "archive"
read_policy = "on-demand"
summary = "Archived legacy module"
owns = ["src/legacy/**"]
`);

 // validate-context stays completely green (broken Markdown links & stale owns are doctor advisories only).
 const validation=await runValidator(root,"validate-context");
 assert.deepEqual(validation.errors,[]);

 // Sync renders topic-only cleanly and omits archive.
 await runSync(root);
 const agents=await readFile(path.join(root,"AGENTS.md"),"utf8");
 assert.match(agents,/`architecture\.md` \[topic; architecture\] — System boundaries/);
 assert.doesNotMatch(agents,/old-archive\.md/);

 const report=await runDoctor(root);
 assert.deepEqual(report.errors,[]);
 assert.ok(report.on_demand_summary);
 assert.equal(report.on_demand_summary.file_count,4);
 assert.equal(report.on_demand_summary.archived_count,1);
 assert.equal(report.on_demand_summary.topic_only_count,1);
 assert.deepEqual(report.on_demand_summary.unowned_constraint_nodes,[]);
 assert.deepEqual(report.on_demand_summary.oversized_files,[]);
 assert.deepEqual(report.on_demand_summary.archive_with_owns,[{path:"project_context/areas/main/old-archive.md",patterns:["src/legacy/**"]}]);
 // Only src/deleted-dir/** is stale (src/app/weather-* prefix src/app exists; archive src/legacy/** is excluded from stale_owns).
 assert.deepEqual(report.on_demand_summary.stale_owns,[{path:"project_context/areas/main/alpha.md",pattern:"src/deleted-dir/**",missing_prefix:"src/deleted-dir"}]);
 // Shared hotspot ancestor attribution catches areas/main.md across 2 hotspots.
 assert.equal(report.on_demand_summary.oversized_match_sets.length,2);
 assert.equal(report.on_demand_summary.shared_hotspot_ancestors[0]?.path,"project_context/areas/main.md");
 assert.equal(report.on_demand_summary.shared_hotspot_ancestors[0]?.hotspot_count,2);

 // Internal links check finds exactly the 3 real broken links/anchors and ignores code spans, fences, external links, and archive source.
 assert.ok(report.internal_links);
 assert.equal(report.internal_links.broken_links.length,3);
 assert.deepEqual(report.internal_links.broken_links.map((entry)=>entry.reason),["missing_target","missing_anchor","missing_anchor"]);

 const advisoryText=report.advisories.join("\n");
 assert.match(advisoryText,/Soft footprint advisory — shared Context file\(s\) repeatedly appear in large match sets: project_context\/areas\/main\.md/);
 const warningText=report.warnings.join("\n");
 assert.doesNotMatch(warningText,/shared Context file\(s\)/);
 assert.match(warningText,/Review archived Context that still declares owns patterns \(src\/legacy\/\*\*\)/);
 assert.match(warningText,/Review stale owns pattern on project_context\/areas\/main\/alpha\.md: "src\/deleted-dir\/\*\*".*update owns, or delete this Context file and remove its context\.toml entry if the governed scope is retired/);
 assert.match(warningText,/Review broken internal Context link/);
 assert.match(warningText,/Review broken internal Context anchor/);

 // Invalid topic-only + owns combination fails validate-context cleanly.
 await writeFile(path.join(root,"project_context/context.toml"),`[[context]]
path = "project_context/architecture.md"
role = "architecture"
read_policy = "on-demand"
routing = "topic-only"
owns = ["src/app/**"]
summary = "Conflicting routing"
`);
 const conflictValidation=await runValidator(root,"validate-context");
 assert.ok(conflictValidation.errors.some((line)=>line.includes('routing = "topic-only"') && line.includes("owns")));
});


