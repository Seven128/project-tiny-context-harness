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
