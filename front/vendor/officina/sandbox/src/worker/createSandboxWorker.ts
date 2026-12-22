// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/** One QuickJS sandbox worker, created from its URL so any bundler emits it as its own chunk. */
export function createSandboxWorker() {
  return new Worker(new URL("./sandboxWorker.ts", import.meta.url), { type: "module", name: "sandbox" });
}
