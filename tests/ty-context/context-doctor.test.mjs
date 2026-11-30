import assert from "node:assert/strict";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";
import {runInit} from "../../packages/ty-context/dist/lib/init.js";
import {runDoctor} from "../../packages/ty-context/dist/lib/doctor.js";
const cli=fileURLToPath(new URL("../../packages/ty-context/dist/cli.js",import.meta.url));
test("doctor size advice is nonblocking by default and strict is an explicit choice",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});await writeFile(path.join(root,"project_context/global.md"),"Durable information.\n".repeat(100));
 const report=await runDoctor(root,{context_file_soft_budget_bytes:10,context_total_soft_budget_bytes:50});
 assert.deepEqual(report.errors,[]);
 assert.match(report.info.join("\n"),/est\. tokens/);
 assert.match(report.warnings.join("\n"),/Review long default Context/);
 assert.match(report.warnings.join("\n"),/Review total default Context size/);
 const args=[cli,"doctor","--context-file-soft-budget","10","--context-total-soft-budget","50"];
 assert.equal(spawnSync(process.execPath,args,{cwd:root}).status,0);
 assert.equal(spawnSync(process.execPath,[...args,"--strict"],{cwd:root}).status,1);
 assert.notEqual(spawnSync(process.execPath,[cli,"doctor","--max-line-length","20"],{cwd:root}).status,0);
});
test("doctor default budgets warn on oversized single default files (6KB) and total default footprint (16KB)",async(t)=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"tiny-doctor-budgets-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await runInit(root,{adopt:false,force:false});
 await writeFile(path.join(root,"project_context/a.md"),"x".repeat(5_500));
 await writeFile(path.join(root,"project_context/b.md"),"y".repeat(5_500));
 await writeFile(path.join(root,"project_context/c.md"),"z".repeat(6_500));
 await writeFile(path.join(root,"project_context/context.toml"),'default_files = ["project_context/a.md", "project_context/b.md", "project_context/c.md"]\n');
 const report=await runDoctor(root);
 assert.deepEqual(report.errors,[]);
 const warnings=report.warnings.join("\n");
 assert.match(warnings,/Review long default Context when useful: project_context\/c\.md/);
 assert.doesNotMatch(warnings,/Review long default Context when useful: project_context\/a\.md/);
 assert.match(warnings,/Review total default Context size when useful:/);
});

