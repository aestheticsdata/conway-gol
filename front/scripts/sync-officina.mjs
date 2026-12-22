// Copies the three Officina packages the Forge runs on into front/vendor/officina/, as they are at one
// commit, and writes that commit to VERSION. To change this code, change it in Officina and sync again.
//
// The one thing added is a first line, `@ts-nocheck`: Officina type-checks its own files, under stricter
// options than the front's (`exactOptionalPropertyTypes`), where two of them only pass. Their types still
// reach the front's code, which is checked against them.
//
//   pnpm sync:officina [path/to/officina] [commit]      (default: ~/dev/officina, HEAD)

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const PACKAGES = ["engine", "providers", "sandbox"];
const THIRD_PARTY = ["zod", "@mlc-ai/web-llm", "quickjs-emscripten"];
const MAX_ARCHIVE_BYTES = 64 * 1024 * 1024;

const front = resolve(import.meta.dirname, "..");
const target = join(front, "vendor", "officina");
const source = resolve(process.argv[2] ?? join(homedir(), "dev", "officina"));
const ref = process.argv[3] ?? "HEAD";

function git(...args) {
  return execFileSync("git", ["-C", source, ...args], { maxBuffer: MAX_ARCHIVE_BYTES });
}

const commit = git("rev-parse", "--verify", `${ref}^{commit}`).toString().trim();

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

// Read from the commit, not from the working tree, so VERSION always tells the truth.
const archive = git("archive", commit, ...PACKAGES.map((name) => `packages/${name}/src`));
execFileSync("tar", ["-x", "-C", target, "--strip-components=1", "--exclude=*.test.ts"], { input: archive });
const header = "// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.\n";
for (const file of readdirSync(target, { recursive: true, encoding: "utf8" })) {
  if (!file.endsWith(".ts")) continue;
  const path = join(target, file);
  writeFileSync(path, header + readFileSync(path, "utf8"));
}
writeFileSync(join(target, "VERSION"), `${commit}\n`);

const { dependencies } = JSON.parse(readFileSync(join(front, "package.json"), "utf8"));
for (const name of PACKAGES) {
  const manifest = JSON.parse(git("show", `${commit}:packages/${name}/package.json`).toString());
  for (const dependency of THIRD_PARTY) {
    const wanted = manifest.dependencies?.[dependency];
    if (wanted && dependencies[dependency] !== wanted) {
      console.warn(`package.json: ${dependency} is ${dependencies[dependency] ?? "missing"}, Officina uses ${wanted}`);
    }
  }
}

console.log(`Officina ${commit.slice(0, 8)} → ${target}`);
