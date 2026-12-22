// Records real Forge runs for Replay: opens the dev server in Chrome, loads a model in the tab exactly as
// Go live does, runs each request and writes the run's whole log as a recording.
//
//   pnpm dev --port 5199
//   node scripts/recordForge.mjs <profile-dir> <out-dir> <tiny|fast> "a still life" "a glider" …
//
// Needs Google Chrome and a WebGPU GPU. The profile folder keeps the weights (0.3 to 0.9 GB) between two
// calls: delete it when the recordings are done.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.FORGE_URL ?? "http://localhost:5199";
const [profile, out, tier, ...requests] = process.argv.slice(2);
if (!profile || !out || !tier || requests.length === 0) {
  console.error('usage: node scripts/recordForge.mjs <profile-dir> <out-dir> <tiny|fast> "request" …');
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const context = await chromium.launchPersistentContext(profile, {
  channel: "chrome",
  headless: process.env.FORGE_HEADED !== "1",
  args: ["--enable-unsafe-webgpu", "--enable-gpu"],
});
const page = context.pages()[0] ?? (await context.newPage());
page.on("console", (message) => {
  if (message.type() === "log" || message.type() === "error") console.log(`  ${message.text()}`);
});

try {
  await page.goto(`${BASE_URL}/login`);
  await page.evaluate(async (wantedTier) => {
    const { ForgeRuntime } = await import("/forge/runtime/ForgeRuntime.ts");
    const { liveRefusal, liveModels } = await import("/forge/runtime/liveModel.ts");
    const { createForgeWorkers } = await import("/forge/runtime/workers.ts");
    const refusal = await liveRefusal(navigator.gpu);
    if (refusal) throw new Error(`this browser cannot go live: ${refusal}`);
    const models = await liveModels();
    const model = models[wantedTier === "tiny" ? 0 : models.length - 1];
    console.log(`model ${model.id} (≈ ${model.sizeGB} GB)`);
    const runtime = new ForgeRuntime({ recordings: [], ...createForgeWorkers() });
    let last = -1;
    await runtime.goLive(model, ({ phase, fraction, bytes }) => {
      const tenth = Math.floor(fraction * 10);
      if (tenth !== last) console.log(`${phase} ${tenth * 10} % (${Math.round(bytes / 1e6)} MB)`);
      last = tenth;
    });
    window.forge = runtime;
  }, tier);

  for (const request of requests) {
    const { progress, recording } = await page.evaluate(async (text) => {
      const finished = await new Promise((resolve) => {
        window.forge.start(text, (progress) => {
          if (progress.outcome !== "running") resolve(progress);
        });
      });
      return { progress: finished, recording: await window.forge.exportRun() };
    }, request);
    const file = `${request.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    writeFileSync(join(out, file), `${JSON.stringify(recording)}\n`);
    console.log(`\n${request} → ${progress.outcome}, plan ${JSON.stringify(progress.plan)} ${progress.error ?? ""}`);
    for (const attempt of progress.attempts) {
      const verdict = attempt.passed ? "passed" : attempt.reasons.join("; ");
      console.log(`  ${attempt.number}. ${verdict}\n${attempt.code.replace(/^/gm, "     ")}`);
    }
  }
} finally {
  await context.close();
}
