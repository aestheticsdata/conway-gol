// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/**
 * The inference worker (WebLLM), created from its URL so the bundler (Next) emits it as its own
 * chunk: WebLLM is fetched only when this runs, on Go live.
 */
export function createInferenceWorker() {
  return new Worker(new URL("./inferenceWorker.ts", import.meta.url), { type: "module", name: "inference" });
}
