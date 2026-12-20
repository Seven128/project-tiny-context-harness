import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtemp,mkdir,readFile,writeFile,rm,symlink} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {runInit} from "../../packages/ty-context/dist/lib/init.js";
import {runSync} from "../../packages/ty-context/dist/lib/sync-engine.js";
import {runDoctor} from "../../packages/ty-context/dist/lib/doctor.js";
import {foldOwnsPatterns} from "../../packages/ty-context/dist/lib/context-catalog/catalog-inline-index.js";
import {writePackageHarnessRoot} from "../../packages/ty-context/dist/lib/package-json-config.js";

const repoRoot=fileURLToPath(new URL("../..",import.meta.url));
const cliPath=path.join(repoRoot,"packages","ty-context","dist","cli.js");

async function fixture(t){const root=await mkdtemp(path.join(os.tmpdir(),"tiny-maintenance-"));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
test("sync preserves user prose, durable files and unrelated local Skills",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 const agents=path.join(root,"AGENTS.md"),global=path.join(root,"project_context/global.md");
 await writeFile(agents,"User before\n"+await readFile(agents,"utf8")+"User after\n");
 await writeFile(global,"Confirmed user decision");
 await mkdir(path.join(root,".agent/skills/my-skill"),{recursive:true});await writeFile(path.join(root,".agent/skills/my-skill/SKILL.md"),"User skill");
 const before=await readFile(agents);assert.deepEqual((await runSync(root)).changed,[]);
 assert.deepEqual(await readFile(agents),before);assert.equal(await readFile(global,"utf8"),"Confirmed user decision");
 assert.equal(await readFile(path.join(root,".agent/skills/my-skill/SKILL.md"),"utf8"),"User skill");
});
test("malformed managed markers block without overwriting startup text",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 const file=path.join(root,"AGENTS.md"),content="User text\n<!-- ty-context:managed:begin -->\nMissing end";await writeFile(file,content);
 assert.ok((await runSync(root)).blocked.length);assert.equal(await readFile(file,"utf8"),content);
});
test("init and sync refuse linked destinations without changing the external target",async(t)=>{
 const outside=await fixture(t);await writeFile(path.join(outside,"outside.md"),"External original");
 const root=await fixture(t);await symlink(path.join(outside,"outside.md"),path.join(root,"AGENTS.md"),"file");
 await assert.rejects(runInit(root,{adopt:false,force:false}),/symlink/);
 assert.equal(await readFile(path.join(outside,"outside.md"),"utf8"),"External original");
 const linked=await fixture(t);await symlink(outside,path.join(linked,"project_context"),process.platform==="win32"?"junction":"dir");
 await assert.rejects(runInit(linked,{adopt:false,force:false}),/symlink|outside/);
 await assert.rejects(readFile(path.join(outside,"global.md")),{code:"ENOENT"});
});
test("custom roots preserve package fields and cannot hide an existing installation",async(t)=>{
 const root=await fixture(t);await writeFile(path.join(root,"package.json"),' {"name":"user-project","private":true}\n');
 await writePackageHarnessRoot(root,".codex");await runInit(root,{adopt:true,force:false});
 const pkg=JSON.parse(await readFile(path.join(root,"package.json"),"utf8"));assert.equal(pkg.name,"user-project");assert.equal(pkg.private,true);
 const before=await readFile(path.join(root,"package.json"));
 await assert.rejects(writePackageHarnessRoot(root,".other"),/cannot relocate/);assert.deepEqual(await readFile(path.join(root,"package.json")),before);
});
test("doctor reports observable startup shadowing without requiring design scaffolding",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 await writeFile(path.join(root,"AGENTS.override.md"),"User override");
 const report=await runDoctor(root);assert.deepEqual(report.errors,[]);assert.match(report.warnings.join("\n"),/AGENTS.override.md/);
 await assert.rejects(readFile(path.join(root,"DESIGN.md")),{code:"ENOENT"});
});
test("doctor reports observable Antigravity startup conditions (GEMINI.md and 24KB AGENTS.md cap)",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 await writeFile(path.join(root,"GEMINI.md"),"# Local Gemini rules\n");
 const agentsPath=path.join(root,"AGENTS.md");
 const original=await readFile(agentsPath,"utf8");
 await writeFile(agentsPath,original+"\n"+"x".repeat(25_000)+"\n");
 const report=await runDoctor(root);assert.deepEqual(report.errors,[]);
 const warnings=report.warnings.join("\n");
 assert.match(warnings,/GEMINI\.md/);
 assert.match(warnings,/24,000 bytes/);
});
test("sync preserves CRLF and LF line endings and heals mixed managed-block EOLs",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 const agentsPath=path.join(root,"AGENTS.md");
 // 1. Pure CRLF file without managed block stays 100% CRLF (zero bare LF).
 await writeFile(agentsPath,"# Project Rules\r\n\r\nLine one\r\nLine two\r\n");
 const appended=await runSync(root);assert.deepEqual(appended.changed,["AGENTS.md"]);
 const afterCrlfAppend=await readFile(agentsPath,"utf8");
 assert.ok(afterCrlfAppend.includes("\r\n"));
 assert.equal(afterCrlfAppend.replace(/\r\n/g,"").includes("\n"),false,"expected zero bare LF in CRLF AGENTS.md");
 // Second sync on pure CRLF is idempotent.
 assert.deepEqual((await runSync(root)).changed,[]);

 // 2. Mixed file (CRLF user prose + LF managed block + trailing bare LF) self-heals to pure CRLF.
 const polluted="# Project Rules\r\n\r\nLine one\r\n\r\n<!-- ty-context:managed:begin -->\nOld LF line\n<!-- ty-context:managed:end -->\n";
 await writeFile(agentsPath,polluted);
 const healed=await runSync(root);assert.deepEqual(healed.changed,["AGENTS.md"]);
 const afterHeal=await readFile(agentsPath,"utf8");
 assert.ok(afterHeal.includes("\r\n"));
 assert.equal(afterHeal.replace(/\r\n/g,"").includes("\n"),false,"expected mixed AGENTS.md to self-heal to pure CRLF");

 // 3. Pure LF file stays 100% LF (zero CRLF).
 await writeFile(agentsPath,"# Unix Rules\n\nLine one\n");
 await runSync(root);
 const afterLf=await readFile(agentsPath,"utf8");
 assert.equal(afterLf.includes("\r\n"),false,"expected zero CRLF in LF AGENTS.md");
 assert.ok(afterLf.includes("\n"));
});
test("sync maintains auto-bounded 2-layer inline Context Map, detects drift in doctor, respects CRLF, fails closed on bad markers, and auto-falls back past 20KB",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 const agentsPath=path.join(root,"AGENTS.md");
 const configPath=path.join(root,".agent/config.yaml");
 const manifestPath=path.join(root,"project_context/context.toml");
 // Fresh init (0 on-demand docs) has no inline Context Map block.
 assert.doesNotMatch(await readFile(agentsPath,"utf8"),/ty-context:index:begin/);

 // Add on-demand docs (plus an archive doc and a summary containing HTML comment markers) with CRLF user prose.
 await mkdir(path.join(root,"project_context/modules"),{recursive:true});
 await writeFile(path.join(root,"project_context/modules/sky.md"),"# Sky\nInitial body.\n");
 await writeFile(path.join(root,"project_context/modules/old.md"),"# Old Archive\n");
 await writeFile(manifestPath,`[[context]]
path = "project_context/modules/sky.md"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/sky/**", "src/spot/**"]
summary = "Sky rules <!-- do not break markers -->"

[[context]]
path = "project_context/modules/old.md"
role = "archive"
read_policy = "on-demand"
summary = "Historical record"
`);
 await writeFile(agentsPath,"# Project Rules\r\n\r\nUser before.\r\n\r\n<!-- ty-context:managed:begin -->\r\nOld\r\n<!-- ty-context:managed:end -->\r\n\r\nUser after.\r\n");

 // Before sync, doctor detects missing inline Context Map.
 const beforeSyncDoc=await runDoctor(root);
 assert.equal(beforeSyncDoc.inline_index?.state,"missing");
 assert.match(beforeSyncDoc.warnings.join("\n"),/missing the synced inline Context map/);

 // Sync embeds the static map cleanly, preserves CRLF & surrounding prose, omits archive, sanitizes markers, and is idempotent.
 const firstSync=await runSync(root);
 assert.deepEqual(firstSync.changed,["AGENTS.md"]);
 assert.deepEqual(firstSync.blocked,[]);
 const syncedAgents=await readFile(agentsPath,"utf8");
 assert.equal(syncedAgents.replace(/\r\n/g,"").includes("\n"),false,"expected pure CRLF after inline map sync");
 assert.match(syncedAgents,/User before\./);
 assert.match(syncedAgents,/User after\./);
 assert.match(syncedAgents,/<!-- ty-context:index:begin -->/);
 assert.match(syncedAgents,/`modules\/sky\.md` \[owns: src\/\{sky,spot\}\/\*\*\] — Sky rules &lt;!-- do not break markers --&gt;/);
 assert.doesNotMatch(syncedAgents,/modules\/old\.md/);
 assert.deepEqual((await runSync(root)).changed,[]);

 // Editing module prose does NOT churn AGENTS.md or trigger doctor drift.
 await writeFile(path.join(root,"project_context/modules/sky.md"),"# Sky\nUpdated prose without changing context.toml.\n");
 assert.deepEqual((await runSync(root)).changed,[]);
 const activeDoc=await runDoctor(root);
 assert.deepEqual(activeDoc.errors,[]);
 assert.equal(activeDoc.inline_index?.state,"active");
 assert.equal(activeDoc.inline_index?.warnings.length,0);
 assert.match(activeDoc.info.join("\n"),/Inline Context map in AGENTS\.md: active/);

 // Editing context.toml summary triggers doctor stale warning until sync is re-run.
 await writeFile(manifestPath,`[[context]]
path = "project_context/modules/sky.md"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/sky/**"]
summary = "Updated sky summary"
`);
 const staleDoc=await runDoctor(root);
 assert.equal(staleDoc.inline_index?.state,"stale");
 assert.match(staleDoc.warnings.join("\n"),/out of sync with project_context\/context\.toml/);
 assert.deepEqual((await runSync(root)).changed,["AGENTS.md"]);
 assert.equal((await runDoctor(root)).inline_index?.state,"active");

 // Explicit opt-out (inline_index: false) removes the map cleanly and stays idempotent.
 const rawConfig=await readFile(configPath,"utf8");
 await writeFile(configPath,`${rawConfig}\ninline_index: false\n`);
 const offBeforeSync=await runDoctor(root);
 assert.equal(offBeforeSync.inline_index?.state,"disabled");
 assert.match(offBeforeSync.warnings.join("\n"),/while inline_index is off/);
 assert.deepEqual((await runSync(root)).changed,["AGENTS.md"]);
 const afterOff=await readFile(agentsPath,"utf8");
 assert.doesNotMatch(afterOff,/ty-context:index:begin/);
 assert.match(afterOff,/User before\./);
 assert.match(afterOff,/User after\./);
 assert.equal(afterOff.replace(/\r\n/g,"").includes("\n"),false,"expected pure CRLF after inline map removal");
 assert.deepEqual((await runSync(root)).changed,[]);
 const offAfterSync=await runDoctor(root);
 assert.equal(offAfterSync.inline_index?.state,"disabled");
 assert.equal(offAfterSync.inline_index?.warnings.length,0);

 // Re-enabling auto mode with heavy user prose (> 20KB combined) auto-falls back cleanly to 3-layer without bloating AGENTS.md.
 await writeFile(configPath,rawConfig);
 await writeFile(agentsPath,`# Heavy Rules\n\n${"u".repeat(17_500)}\n\n<!-- ty-context:managed:begin -->\nOld\n<!-- ty-context:managed:end -->\n`);
 const capSync=await runSync(root);
 assert.deepEqual(capSync.blocked,[]);
 assert.match((capSync.notices ?? []).join("\n"),/Falling back to 3-layer/);
 assert.doesNotMatch(await readFile(agentsPath,"utf8"),/ty-context:index:begin/);
 const capDoc=await runDoctor(root);
 assert.equal(capDoc.inline_index?.state,"auto_disabled_cap");
 assert.equal(capDoc.inline_index?.warnings.length,0);

 // Malformed inline index markers block without overwriting AGENTS.md.
 const broken="User text\n<!-- ty-context:managed:begin -->\nOK\n<!-- ty-context:managed:end -->\n<!-- ty-context:index:begin -->\nUnclosed\n";
 await writeFile(agentsPath,broken);
 const blocked=await runSync(root);
 assert.ok(blocked.blocked.some((line)=>line.includes("inline index")));
 assert.equal(await readFile(agentsPath,"utf8"),broken);
});
test("foldOwnsPatterns produces optimal single-level braces and doctor warns when inline Context Map headroom is below 1KB",async(t)=>{
 // Shared prefix + shared /** suffix
 assert.deepEqual(
  foldOwnsPatterns(["apps/miniapp/src/components/**","apps/miniapp/src/styles/**","apps/miniapp/src/theme/**"]),
  ["apps/miniapp/src/{components,styles,theme}/**"],
 );
 // Chooses deeper subgroup folding when shorter than outer flat brace
 assert.deepEqual(
  foldOwnsPatterns(["packages/pkg/source-mappings.yaml","packages/pkg/src/lib/a.ts","packages/pkg/src/lib/b.ts","packages/pkg/src/lib/c.ts"]),
  ["packages/pkg/source-mappings.yaml","packages/pkg/src/lib/{a.ts,b.ts,c.ts}"],
 );
 // Never emits nested braces and preserves patterns containing existing braces
 const mixed=foldOwnsPatterns(["apps/x/src/pages/map/*","apps/x/src/pages/map/native/*","apps/x/src/pages/map/native/a/**","apps/x/src/pages/map/native/b/**"]);
 assert.equal(mixed.some((entry)=>/\{[^{}]*\{/.test(entry)),false);
 assert.deepEqual(foldOwnsPatterns(["src/{a,b}/**","src/c/**"]),["src/{a,b}/**","src/c/**"]);

 // Doctor headroom warning triggers when active inline map leaves < 1KB before 20KB AGENTS.md cap.
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 await mkdir(path.join(root,"project_context/modules"),{recursive:true});
 await mkdir(path.join(root,"src/sky"),{recursive:true});
 await writeFile(path.join(root,"project_context/modules/sky.md"),"# Sky\n");
 await writeFile(path.join(root,"project_context/context.toml"),`[[context]]
path = "project_context/modules/sky.md"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/sky/**"]
summary = "Sky boundaries"
`);
 // Size user prose dynamically from the actual synced AGENTS.md baseline so total lands ~19.4KB (< 20KB cap, < 1KB headroom).
 const agentsPath=path.join(root,"AGENTS.md");
 await writeFile(agentsPath,`# Rules\n\n<!-- ty-context:managed:begin -->\nOld\n<!-- ty-context:managed:end -->\n`);
 await runSync(root);
 const baselineBytes=Buffer.byteLength(await readFile(agentsPath,"utf8"),"utf8");
 const fillerBytes=Math.max(0,19_400-baselineBytes);
 await writeFile(agentsPath,`# Rules\n\n${"u".repeat(fillerBytes)}\n\n<!-- ty-context:managed:begin -->\nOld\n<!-- ty-context:managed:end -->\n`);
 await runSync(root);
 const report=await runDoctor(root);
 assert.equal(report.inline_index?.state,"active");
 assert.equal(report.inline_index?.tier,"full");
 assert.ok((report.inline_index?.agents_headroom_bytes ?? 9999) < 1_024);
 assert.match(report.warnings.join("\n"),/nearing its safety cap/);
});
test("sync steps down gradually across full -> core -> compact inline Context Map tiers before falling back to 3-layer",async(t)=>{
 const root=await fixture(t);await runInit(root,{adopt:false,force:false});
 await mkdir(path.join(root,"project_context/modules"),{recursive:true});
 await mkdir(path.join(root,"project_context/ops"),{recursive:true});
 await mkdir(path.join(root,"src/core"),{recursive:true});
 await mkdir(path.join(root,"infra/deploy"),{recursive:true});

 const entries=[];
 // 12 code-owned modules with verbose summaries (each ~200B full, ~130B compact)
 for(let i=1;i<=12;i+=1){
  const file=`project_context/modules/mod-${String(i).padStart(2,"0")}.md`;
  await writeFile(path.join(root,file),`# Module ${i}\n`);
  entries.push(`[[context]]
path = "${file}"
role = "subdomain"
read_policy = "on-demand"
owns = ["src/core/mod-${String(i).padStart(2,"0")}/**"]
summary = "Module ${i} verbose lifecycle and state boundary description that stays readable in full mode but can safely trim when compact tier activates"
`);
 }
 // 1 owned deployment doc (MUST stay in core tier because it has owns)
 await writeFile(path.join(root,"project_context/ops/deploy-hub.md"),"# Deploy Hub\n");
 entries.push(`[[context]]
path = "project_context/ops/deploy-hub.md"
role = "deployment"
read_policy = "on-demand"
owns = ["infra/deploy/**"]
summary = "Deployment hub owning infrastructure definitions"
`);
 // 1 topic-only doc (MUST stay in core tier)
 await writeFile(path.join(root,"project_context/architecture.md"),"# Architecture\n");
 entries.push(`[[context]]
path = "project_context/architecture.md"
role = "architecture"
read_policy = "on-demand"
routing = "topic-only"
summary = "Cross-cutting repository boundaries"
`);
 // 16 unowned operational runbooks (deferrable in core tier)
 for(let i=1;i<=16;i+=1){
  const file=`project_context/ops/runbook-${String(i).padStart(2,"0")}.md`;
  await writeFile(path.join(root,file),`# Runbook ${i}\n`);
  entries.push(`[[context]]
path = "${file}"
role = "${i%2===0?"deployment":"verification"}"
read_policy = "on-demand"
summary = "Low-frequency operational runbook number ${i} for release preview, host bootstrap, and incident drill checks"
`);
 }
 await writeFile(path.join(root,"project_context/context.toml"),entries.join("\n"));

 // Measure actual managed-block bytes so tier-boundary padding stays decoupled from AGENTS_CORE.md wording length.
 const agentsPath=path.join(root,"AGENTS.md");
 const managedBaseBytes=Buffer.byteLength(await readFile(agentsPath,"utf8"),"utf8");

 // Case 1: User prose sized so full (~6KB map + ~15.4KB non-map > 20KB) steps down cleanly to core tier (~3.3KB map -> ~18.7KB total).
 await writeFile(agentsPath,`# Project Rules\n\n${"u".repeat(Math.max(0,15_400-managedBaseBytes))}\n\n<!-- ty-context:managed:begin -->\nOld\n<!-- ty-context:managed:end -->\n`);
 const coreSync=await runSync(root);
 assert.deepEqual(coreSync.blocked,[]);
 assert.match((coreSync.notices ?? []).join("\n"),/stepped down to core tier/);
 const coreAgents=await readFile(agentsPath,"utf8");
 assert.match(coreAgents,/## Context Map \(`project_context\/context\.toml`, core tier\)/);
 assert.match(coreAgents,/`modules\/mod-01\.md` \[owns: src\/core\/mod-01\/\*\*\]/);
 assert.match(coreAgents,/`ops\/deploy-hub\.md` \[owns: infra\/deploy\/\*\*\]/);
 assert.match(coreAgents,/`architecture\.md` \[topic; architecture\]/);
 assert.doesNotMatch(coreAgents,/`ops\/runbook-01\.md`/);
 assert.match(coreAgents,/Operational runbooks \(16 verification\/deployment docs without owns under `ops\/\*\*`\): inspect `project_context\/context\.toml`/);
 assert.deepEqual((await runSync(root)).changed,[]);
 const coreDoctor=await runDoctor(root);
 assert.equal(coreDoctor.inline_index?.state,"active");
 assert.equal(coreDoctor.inline_index?.tier,"core");
 assert.equal(coreDoctor.inline_index?.deferred_operational_count,16);
 assert.match(coreDoctor.info.join("\n"),/tier=core; 16 unowned verification\/deployment runbooks deferred/);

 // Case 2: Slightly more user prose pushes core (>20KB) down to compact tier (descriptions trimmed, paths & owns intact).
 await writeFile(agentsPath,`# Project Rules\n\n${"u".repeat(Math.max(0,17_200-managedBaseBytes))}\n\n<!-- ty-context:managed:begin -->\nOld\n<!-- ty-context:managed:end -->\n`);
 const compactSync=await runSync(root);
 assert.deepEqual(compactSync.blocked,[]);
 assert.match((compactSync.notices ?? []).join("\n"),/stepped down to compact tier/);
 const compactAgents=await readFile(agentsPath,"utf8");
 assert.match(compactAgents,/## Context Map \(`project_context\/context\.toml`, compact tier\)/);
 assert.match(compactAgents,/`modules\/mod-12\.md` \[owns: src\/core\/mod-12\/\*\*\] — [^…\n]+…/);
 assert.deepEqual((await runSync(root)).changed,[]);
 const compactDoctor=await runDoctor(root);
 assert.equal(compactDoctor.inline_index?.state,"active");
 assert.equal(compactDoctor.inline_index?.tier,"compact");
 assert.equal(compactDoctor.inline_index?.deferred_operational_count,16);

 // Case 3: More user prose pushes compact (>20KB) down to outline tier (~0.9KB coarse directory signpost for 3-layer lookup).
 await writeFile(agentsPath,`# Project Rules\n\n${"u".repeat(Math.max(0,18_500-managedBaseBytes))}\n\n<!-- ty-context:managed:begin -->\nOld\n<!-- ty-context:managed:end -->\n`);
 const outlineSync=await runSync(root);
 assert.deepEqual(outlineSync.blocked,[]);
 assert.match((outlineSync.notices ?? []).join("\n"),/stepped down to outline tier/);
 const outlineAgents=await readFile(agentsPath,"utf8");
 assert.match(outlineAgents,/## Context Map \(`project_context\/context\.toml`, outline tier\)/);
 assert.match(outlineAgents,/Owned code areas \(`owns`\): `src\/core\/\*\*` \(12 docs\), `infra\/deploy\/\*\*` \(1 doc\)/);
 assert.match(outlineAgents,/Cross-cutting \/ topic docs \(1\): `architecture\.md`/);
 assert.match(outlineAgents,/Operational runbooks \(16 verification\/deployment docs without owns under `ops\/\*\*`\)/);
 assert.deepEqual((await runSync(root)).changed,[]);
 const outlineDoctor=await runDoctor(root);
 assert.equal(outlineDoctor.inline_index?.state,"active");
 assert.equal(outlineDoctor.inline_index?.tier,"outline");
 assert.equal(outlineDoctor.inline_index?.deferred_operational_count,16);
 assert.match(outlineDoctor.info.join("\n"),/tier=outline; 16 unowned verification\/deployment runbooks deferred/);
});
test("top-level CLI handles --help, -h, --version, -v, and version",async()=>{
 const expectedVersion=JSON.parse(await readFile(path.join(repoRoot,"packages/ty-context/package.json"),"utf8")).version;
 for(const flag of ["--help","-h","help"]){
  const result=spawnSync(process.execPath,[cliPath,flag],{cwd:repoRoot,encoding:"utf8",windowsHide:true});
  assert.equal(result.status,0,`${flag}: ${result.stderr}`);
  assert.match(result.stdout,/ty-context commands:/);
 }
 for(const flag of ["--version","-v","version"]){
  const result=spawnSync(process.execPath,[cliPath,flag],{cwd:repoRoot,encoding:"utf8",windowsHide:true});
  assert.equal(result.status,0,`${flag}: ${result.stderr}`);
  assert.equal(result.stdout.trim(),expectedVersion);
 }
});
