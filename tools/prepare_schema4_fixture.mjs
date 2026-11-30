import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,openSync,closeSync,unlinkSync,existsSync,readFileSync,writeFileSync,renameSync,rmSync} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

export const SCHEMA4_BASELINE = "8cf2391295cbec271f148dc44f074bedeea767b5";
const CACHE_STAMP_FILE = ".schema4-fixture-ready.json";

export function prepareSchema4Fixture(repository) {
  // Always verify the pinned baseline Git object is available (CI fetch-depth 0 invariant).
  execFileSync("git", ["cat-file", "-e", `${SCHEMA4_BASELINE}^{commit}`], {cwd: repository, stdio: "pipe"});
  const parent = path.join(repository, ".artifacts/schema4-fixtures");
  mkdirSync(parent, {recursive: true});
  const cacheRoot = path.join(parent, `baseline-${SCHEMA4_BASELINE.slice(0, 12)}`);
  const cachedPackageRoot = path.join(cacheRoot, "packages/ty-context");
  if (isValidCachedFixture(cacheRoot, cachedPackageRoot)) {
    return cachedPackageRoot;
  }

  const staging = mkdtempSync(path.join(parent, "staging-"));
  try {
    const archive = path.join(staging, "source.tar");
    const descriptor = openSync(archive, "wx");
    try {
      execFileSync(
        "git",
        ["archive", "--format=tar", SCHEMA4_BASELINE, "packages/ty-context", "package.json", "package-lock.json"],
        {cwd: repository, stdio: ["ignore", descriptor, "pipe"]},
      );
    } finally {
      closeSync(descriptor);
    }
    execFileSync("tar", ["-xf", archive, "-C", staging], {stdio: "pipe"});
    unlinkSync(archive);
    const packageRoot = path.join(staging, "packages/ty-context");
    const npmCli = process.env.npm_execpath ?? path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
    execFileSync(
      process.execPath,
      [npmCli, "ci", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"],
      {cwd: staging, stdio: "pipe", windowsHide: true},
    );
    execFileSync(
      process.execPath,
      [path.join(staging, "node_modules/typescript/lib/tsc.js"), "-p", path.join(packageRoot, "tsconfig.json")],
      {cwd: staging, stdio: "pipe", windowsHide: true},
    );
    writeFileSync(
      path.join(staging, CACHE_STAMP_FILE),
      JSON.stringify({baseline: SCHEMA4_BASELINE, node_major: process.versions.node.split(".")[0]}),
    );
    try {
      rmSync(cacheRoot, {recursive: true, force: true});
      renameSync(staging, cacheRoot);
      return cachedPackageRoot;
    } catch {
      // Another concurrent runner may have populated cacheRoot first; reuse it if valid.
      if (isValidCachedFixture(cacheRoot, cachedPackageRoot)) {
        rmSync(staging, {recursive: true, force: true});
        return cachedPackageRoot;
      }
      return packageRoot;
    }
  } catch (error) {
    rmSync(staging, {recursive: true, force: true});
    throw error;
  }
}

function isValidCachedFixture(cacheRoot, packageRoot) {
  const stampPath = path.join(cacheRoot, CACHE_STAMP_FILE);
  if (!existsSync(stampPath) || !existsSync(path.join(packageRoot, "dist/cli.js"))) return false;
  try {
    const stamp = JSON.parse(readFileSync(stampPath, "utf8"));
    return stamp.baseline === SCHEMA4_BASELINE && stamp.node_major === process.versions.node.split(".")[0];
  } catch {
    return false;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(prepareSchema4Fixture(path.resolve(fileURLToPath(new URL("..", import.meta.url)))));
}
