// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/// <reference lib="webworker" />
import { CreateMLCEngine } from "@mlc-ai/web-llm";
import { METER_FLUSH_MS } from "@providers/browser/constants";
import { InferenceHost } from "@providers/browser/InferenceHost";
import { batchedBytes, meterCacheAdds } from "@providers/browser/weightMeter";

import type { EngineFactory, MlcEngineLike, ToWorker } from "@providers/browser/interfaces/browserTypes";

// The inference worker: the single place WebGPU work happens. Started by the app with
// `new Worker(new URL("@officina/providers/inference-worker", import.meta.url), { type: "module" })`.
const factory: EngineFactory = async (models, onProgress) =>
  (await CreateMLCEngine(models, {
    initProgressCallback: (report) =>
      onProgress({ fraction: report.progress, text: report.text, elapsedSeconds: report.timeElapsed }),
  })) as unknown as MlcEngineLike;

const host = new InferenceHost(factory, (message) => self.postMessage(message));
// The weights are counted as they stream in, so a load shows life between WebLLM's per-shard reports.
if (typeof Cache !== "undefined") {
  meterCacheAdds(Cache.prototype, {
    fetch: (request) => fetch(request),
    onChunk: batchedBytes((bytes) => host.received(bytes), METER_FLUSH_MS),
  });
}
self.addEventListener("message", (event: MessageEvent<ToWorker>) => {
  void host.handle(event.data);
});
