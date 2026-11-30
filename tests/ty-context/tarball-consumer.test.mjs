import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";

const repository=fileURLToPath(new URL("../..",import.meta.url));
const npmCli=process.env.npm_execpath ?? path.join(path.dirname(process.execPath),"node_modules/npm/bin/npm-cli.js");
const packagedSkillTrees={
  "design-resource":[
    "SKILL.md",
    "agents/openai.yaml",
    "references/adoption.md",
    "references/design-method.md",
    "references/design-reasoning.md",
    "references/motion.md",
    "references/patterns.md",
    "references/stitch.md",
    "references/visual-language.md",
  ],
  "development-execution":[
    "SKILL.md",
    "references/engineering-boundaries.md",
    "references/runtime-verification.md",
  ],
  "durable-goal":[
    "SKILL.md",
    "references/technical-implementation.md",
  ],
  "handoff":[
    "SKILL.md",
    "references/host-modes.md",
  ],
  "solution-research":[
    "SKILL.md",
    "references/full-cost-framework.md",
  ],
};
const allPackagedSkillFiles=Object.entries(packagedSkillTrees)
  .flatMap(([skill,relFiles])=>relFiles.map(file=>`${skill}/${file}`))
  .sort();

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

test("actual tarball supports 5 optional skills, minimal init, skill install, L1 discovery and real schema4 upgrade",async(t)=>{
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
  assert.deepEqual(entries.filter(file=>file.startsWith("assets/skills/")).sort(),
    allPackagedSkillFiles.map(file=>`assets/skills/${file}`));
  assert.ok(!entries.some(file=>/^(?:dist\/.*(?:long-task|design-resource|design-authority|symbolic)|assets\/(?:runtime|templates))/.test(file)));
  run(root,[npmCli,"install","--ignore-scripts","--no-audit","--no-fund","--prefer-offline",tarball]);
  const installed=path.join(root,"node_modules/project-tiny-context-harness"),cli=path.join(installed,"dist/cli.js");
  const packagedSkillsRoot=path.join(installed,"assets/skills");
  const canonicalSkillsRoot=path.join(repository,".agents/ty-context-managed/skills");
  assert.deepEqual(await files(packagedSkillsRoot),allPackagedSkillFiles);
  assert.deepEqual(await files(canonicalSkillsRoot),allPackagedSkillFiles);
  for(const file of allPackagedSkillFiles) {
    // Source parity permits CRLF normalization; preserve every other byte here.
    const expected=(await readFile(path.join(canonicalSkillsRoot,file),"utf8")).replace(/\r\n/g,"\n");
    assert.equal((await readFile(path.join(packagedSkillsRoot,file),"utf8")).replace(/\r\n/g,"\n"),expected,file);
  }
  const {parse:parseYaml}=createRequire(path.join(installed,"package.json"))("yaml");
  const skillMetadata=parseYaml(await readFile(path.join(packagedSkillsRoot,"design-resource/agents/openai.yaml"),"utf8"));
  assert.deepEqual(skillMetadata.dependencies.tools.map(({type,value,transport,url})=>({type,value,transport,url})),[
    {type:"mcp",value:"stitch",transport:"streamable_http",url:"https://stitch.googleapis.com/mcp"},
  ]);
  const pkg=JSON.parse(await readFile(path.join(installed,"package.json"),"utf8"));
  for(const name of ["@google/design.md","impeccable","re2js"])assert.equal(pkg.dependencies[name],undefined);
  const packedReadme=await readFile(path.join(installed,"README.md"),"utf8");
  const readmeVersionMatch=/\*\*Source version\*\*:\s*`([^`]+)`/.exec(packedReadme);
  assert.ok(readmeVersionMatch,"packed README.md must declare Source version");
  assert.equal(readmeVersionMatch[1],pkg.version,"packed README.md version must match package.json");
  assert.equal(run(root,[cli,"--version"]).trim(),pkg.version);
  assert.match(run(root,[cli,"--help"]),/ty-context commands:/);
  const fresh=path.join(root,"fresh");await mkdir(fresh);
  run(fresh,[cli,"init"]);
  assert.deepEqual(await files(fresh),[".agent/config.yaml","AGENTS.md","project_context/context.toml","project_context/global.md"]);
  const startup=await readFile(path.join(fresh,"AGENTS.md"),"utf8");
  assert.ok(startup.includes((await readFile(path.join(installed,"assets/agents/AGENTS_CORE.md"),"utf8")).trim()));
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
  const listed=JSON.parse(run(fresh,[cli,"skill","list","--target",".agents/skills","--json"]));
  assert.deepEqual(listed.skills.map(s=>s.name),Object.keys(packagedSkillTrees).sort());
  assert.ok(listed.skills.every(s=>s.state==="available"));
  run(fresh,[cli,"skill","install","--all","--target",".agents/skills"]);
  const localSkillsRoot=path.join(fresh,".agents/skills");
  const expectedInstalledSkillFiles=[
    ...allPackagedSkillFiles,
    ...Object.keys(packagedSkillTrees).map(skill=>`${skill}/.ty-context-skill.json`),
  ].sort();
  assert.deepEqual(await files(localSkillsRoot),expectedInstalledSkillFiles);
  const editedPath=path.join(localSkillsRoot,"design-resource/SKILL.md");
  const editedBytes=Buffer.concat([await readFile(editedPath),Buffer.from("\nProject-local edit.\n")]);
  await writeFile(editedPath,editedBytes);
  const collision=spawnSync(process.execPath,[cli,"skill","install","design-resource","--target",".agents/skills"],{cwd:fresh,encoding:"utf8",windowsHide:true});
  assert.notEqual(collision.status,0);
  assert.match(collision.stderr,/skill_already_exists/);
  const localAdapterPath=path.join(localSkillsRoot,"design-resource/local/adapter.md");
  const localNestedPath=path.join(localSkillsRoot,"design-resource/local/nested/rules.md");
  const staleUpstreamPath=path.join(localSkillsRoot,"design-resource/stale.md");
  const unrelatedSkillPath=path.join(localSkillsRoot,"project-only-skill/SKILL.md");
  await mkdir(path.dirname(localNestedPath),{recursive:true});
  await mkdir(path.dirname(unrelatedSkillPath),{recursive:true});
  await writeFile(localAdapterPath,"# Project design adapter\n");
  await writeFile(localNestedPath,"nested rule\n");
  await writeFile(staleUpstreamPath,"stale\n");
  await writeFile(unrelatedSkillPath,"# Project-only skill\n");
  const optedInFiles=await files(fresh);
  run(fresh,[cli,"sync"]);
  assert.deepEqual(await files(fresh),optedInFiles);
  assert.deepEqual(await readFile(editedPath),editedBytes);
  // Modified managed skill must fail closed without --overwrite.
  const refusedUpdate=spawnSync(process.execPath,[cli,"skill","update","design-resource","--target",".agents/skills"],{cwd:fresh,encoding:"utf8",windowsHide:true});
  assert.notEqual(refusedUpdate.status,0);
  assert.match(refusedUpdate.stderr,/skill_modified/);
  assert.equal(await readFile(staleUpstreamPath,"utf8"),"stale\n");
  // Explicit --overwrite refreshes modified managed skill while preserving local/** and unrelated skills.
  const updateReport=JSON.parse(run(fresh,[cli,"skill","update","design-resource","--target",".agents/skills","--overwrite","--json"]));
  assert.equal(updateReport.results.length,1);
  assert.equal(updateReport.results[0].action,"updated");
  assert.equal(updateReport.results[0].previous_state,"managed-modified");
  assert.deepEqual(updateReport.results[0].changes.removed,["stale.md"]);
  assert.deepEqual(updateReport.results[0].preserved_local,["local/adapter.md","local/nested/rules.md"]);
  assert.equal((await readFile(editedPath,"utf8")).replace(/\r\n/g,"\n"),(await readFile(path.join(packagedSkillsRoot,"design-resource/SKILL.md"),"utf8")).replace(/\r\n/g,"\n"));
  await assert.rejects(readFile(staleUpstreamPath),{code:"ENOENT"});
  assert.equal(await readFile(localAdapterPath,"utf8"),"# Project design adapter\n");
  assert.equal(await readFile(localNestedPath,"utf8"),"nested rule\n");
  assert.equal(await readFile(unrelatedSkillPath,"utf8"),"# Project-only skill\n");
  // Unmanaged same-name directory is never overwritten by skill update even with --overwrite.
  await rm(path.join(localSkillsRoot,"solution-research/.ty-context-skill.json"));
  await writeFile(path.join(localSkillsRoot,"solution-research/custom.yaml"),"private: true\n");
  const refusedUnmanaged=spawnSync(process.execPath,[cli,"skill","update","solution-research","--target",".agents/skills","--overwrite"],{cwd:fresh,encoding:"utf8",windowsHide:true});
  assert.notEqual(refusedUnmanaged.status,0);
  assert.match(refusedUnmanaged.stderr,/skill_unmanaged/);
  assert.equal(await readFile(path.join(localSkillsRoot,"solution-research/custom.yaml"),"utf8"),"private: true\n");
  assert.equal(await readFile(path.join(fresh,"AGENTS.md"),"utf8"),startup);
  assert.deepEqual(JSON.parse(run(fresh,[cli,"context","list","--default","--json"])),defaults);
  run(fresh,[cli,"validate-context"]);
  const legacy=path.join(root,"legacy");await mkdir(legacy);
  run(legacy,[path.join(baseline,"dist/cli.js"),"init","--adopt","--harness-folder",".agent"]);
  const legacyGlobal=await readFile(path.join(legacy,"project_context/global.md"));
  run(legacy,[cli,"upgrade","--sessions-stopped"]);
  assert.deepEqual(await readFile(path.join(legacy,"project_context/global.md")),legacyGlobal);
  run(legacy,[cli,"sync"]);run(legacy,[cli,"validate-context"]);
  assert.match(await readFile(path.join(legacy,".agent/config.yaml"),"utf8"),/schema_version: ["']?5/);
});
