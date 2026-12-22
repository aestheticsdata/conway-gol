// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
export const PATCH_POLICY = { finishThenRerun: "finish-then-rerun", abortNow: "abort-now" } as const;

export const PATCH_OP = {
  setConfig: "setConfig",
  addNode: "addNode",
  removeNode: "removeNode",
  addEdge: "addEdge",
  removeEdge: "removeEdge",
  insertOnEdge: "insertOnEdge",
} as const;
