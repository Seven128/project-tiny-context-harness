import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";

const repository=fileURLToPath(new URL("../..",import.meta.url));
const npmCli=process.env.npm_execpath ?? path.join(path.dirname(process.execPath),"node_modules/npm/bin/npm-cli.js");

function run(cwd,args) {
  const result=spawnSync(process.execPath,args,{cwd,encoding:"utf8",windowsHide:true});
  assert.equal(result.status,0,`${args.join(" ")}\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
}
async function files(root,relative="") {
  const result=[];
  for(const entry of await readdir(path.join(root,relative),{withFileTypes:true})) {
    const child=relative?`${relative}/${entry.name}`:entry.name;
    if(entry.isDirectory())result.push(...await files(root,child));else result.push(child);
  }
  return result.sort();
}

test("actual tarball stays pure context glue (no bundled skills), supports minimal init, L1 discovery, preserves existing repo skills, and upgrades schema4",async(t)=>{
  const baseline=process.env.TY_CONTEXT_SCHEMA4_ROOT;
  assert.ok(baseline,"The package suite must prepare the pinned schema4 baseline");
  const root=await mkdtemp(path.join(os.tmpdir(),"tiny-tarball-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  let tarball,entries;
  if (process.env.TY_CONTEXT_TARBALL) {
    tarball=path.resolve(process.env.TY_CONTEXT_TARBALL);
    const listing=spawnSync("tar",["-tf",tarball],{encoding:"utf8",windowsHide:true});
    assert.equal(listing.status,0,listing.stderr);
    entries=listing.stdout.trim().split(/\r?\n/).map(file=>file.replace(/^package\//,""));
  } else {
    const packed=JSON.parse(run(path.join(repository,"packages/ty-context"),[npmCli,"pack","--ignore-scripts","--json","--pack-destination",root]));
    assert.equal(packed.length,1);
    entries=packed[0].files.map(file=>file.path);
    tarball=path.join(root,packed[0].filename);
  }
  assert.ok(entries.includes("dist/cli.js"));assert.ok(entries.includes("assets/agents/AGENTS_CORE.md"));
  assert.ok(entries.includes("migrations/schema-4-owned-assets.json"));
  assert.ok(!entries.includes("source-mappings.yaml"));
  assert.deepEqual(entries.filter(file=>file.startsWith("assets/skills/")),[]);
  assert.ok(!entries.some(file=>/^(?:dist\/.*(?:long-task|design-resource|design-authority|symbolic|skills)|assets\/(?:runtime|templates|skills))/.test(file)));
  run(root,[npmCli,"install","--ignore-scripts","--no-audit","--no-fund","--prefer-offline",tarball]);
  const installed=path.join(root,"node_modules/project-tiny-context-harness"),cli=path.join(installed,"dist/cli.js");
  const pkg=JSON.parse(await readFile(path.join(installed,"package.json"),"utf8"));
  for(const name of ["@google/design.md","impeccable","re2js"])assert.equal(pkg.dependencies[name],undefined);
  const packedReadme=await readFile(path.join(installed,"README.md"),"utf8");
  const readmeVersionMatch=/\*\*Source version\*\*:\s*`([^`]+)`/.exec(packedReadme);
  assert.ok(readmeVersionMatch,"packed README.md must declare Source version");
  assert.equal(readmeVersionMatch[1],pkg.version,"packed README.md version must match package.json");
  assert.equal(run(root,[cli,"--version"]).trim(),pkg.version);
  assert.match(run(root,[cli,"--help"]),/ty-context commands:/);
  assert.doesNotMatch(run(root,[cli,"--help"]),/\bskill list\b/);

  const fresh=path.join(root,"fresh");await mkdir(fresh);
  run(fresh,[cli,"init"]);
  assert.deepEqual(await files(fresh),[".agent/config.yaml","AGENTS.md","project_context/context.toml","project_context/global.md"]);
  const startup=await readFile(path.join(fresh,"AGENTS.md"),"utf8");
  assert.ok(startup.includes((await readFile(path.join(installed,"assets/agents/AGENTS_CORE.md"),"utf8")).trim()));
  assert.doesNotMatch(startup,/ty-context skill list/);
  run(fresh,[cli,"sync"]);assert.equal(await readFile(path.join(fresh,"AGENTS.md"),"utf8"),startup);
  assert.deepEqual(await files(fresh),[".agent/config.yaml","AGENTS.md","project_context/context.toml","project_context/global.md"]);

  const defaults=JSON.parse(run(fresh,[cli,"context","list","--default","--json"]));
  assert.equal(defaults.complete,true);
  assert.deepEqual(defaults.files.map(file=>file.path),["project_context/global.md"]);
  const index=JSON.parse(run(fresh,[cli,"context","list","--index","--json"]));
  assert.equal(index.complete,true);
  assert.equal(index.default_count,1);
  assert.deepEqual(index.entries.map(entry=>entry.path),["project_context/global.md"]);
  const lookup=JSON.parse(run(fresh,[cli,"context","for","project_context/global.md","--json"]));
  assert.equal(lookup.complete,true);
  assert.deepEqual(lookup.matches.map(match=>match.entry.path),["project_context/global.md"]);
  run(fresh,[cli,"validate-context"]);

  for(const command of ["long-task","design-resource","design-authority"]) {
    const retired=spawnSync(process.execPath,[cli,command,"help"],{cwd:fresh,encoding:"utf8",windowsHide:true});
    assert.notEqual(retired.status,0);
    assert.match(retired.stderr,/retired in schema 5/);
  }
  const retiredSkill=spawnSync(process.execPath,[cli,"skill","list"],{cwd:fresh,encoding:"utf8",windowsHide:true});
  assert.notEqual(retiredSkill.status,0);
  assert.match(retiredSkill.stderr,/retired in 0\.14\.0/);
  assert.match(retiredSkill.stderr,/project-workflow-skills/);

  // Existing project-owned skill directories (including prior 0.13.x installs) are never deleted by sync or upgrade.
  const priorSkillPath=path.join(fresh,".agents/skills/design-resource/SKILL.md");
  const priorProvenancePath=path.join(fresh,".agents/skills/design-resource/.ty-context-skill.json");
  const priorCustomPath=path.join(fresh,".codex/skills/project-only-skill/SKILL.md");
  await mkdir(path.dirname(priorSkillPath),{recursive:true});
  await mkdir(path.dirname(priorCustomPath),{recursive:true});
  await writeFile(priorSkillPath,"# Existing 0.13.x skill\n");
  await writeFile(priorProvenancePath,"{\"schema\":1}\n");
  await writeFile(priorCustomPath,"# Project-only skill\n");
  const beforeSync=await files(fresh);
  assert.match(run(fresh,[cli,"upgrade","--check"]),/sync-only/);
  run(fresh,[cli,"sync"]);
  assert.deepEqual(await files(fresh),beforeSync);
  assert.equal(await readFile(priorSkillPath,"utf8"),"# Existing 0.13.x skill\n");
  assert.equal(await readFile(priorProvenancePath,"utf8"),"{\"schema\":1}\n");
  assert.equal(await readFile(priorCustomPath,"utf8"),"# Project-only skill\n");
  assert.equal(await readFile(path.join(fresh,"AGENTS.md"),"utf8"),startup);
  run(fresh,[cli,"validate-context"]);

  const legacy=path.join(root,"legacy");await mkdir(legacy);
  run(legacy,[path.join(baseline,"dist/cli.js"),"init","--adopt","--harness-folder",".agent"]);
  const legacyGlobal=await readFile(path.join(legacy,"project_context/global.md"));
  run(legacy,[cli,"upgrade","--sessions-stopped"]);
  assert.deepEqual(await readFile(path.join(legacy,"project_context/global.md")),legacyGlobal);
  run(legacy,[cli,"sync"]);run(legacy,[cli,"validate-context"]);
  assert.match(await readFile(path.join(legacy,".agent/config.yaml"),"utf8"),/schema_version: ["']?5/);
});
