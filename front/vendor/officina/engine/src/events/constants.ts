// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
export const EVENT = {
  runStarted: "RunStarted",
  nodeStarted: "NodeStarted",
  tokenStreamed: "TokenStreamed",
  modelCalled: "ModelCalled",
  nodeProgressed: "NodeProgressed",
  nodeSucceeded: "NodeSucceeded",
  nodeFailed: "NodeFailed",
  nodeSkipped: "NodeSkipped",
  gateVerdict: "GateVerdict",
  humanRequested: "HumanRequested",
  humanResolved: "HumanResolved",
  loopIterated: "LoopIterated",
  configPatched: "ConfigPatched",
  runPaused: "RunPaused",
  runResumed: "RunResumed",
  runForked: "RunForked",
  runFinished: "RunFinished",
} as const;

export const RUN_STATUS = {
  running: "running",
  paused: "paused",
  succeeded: "succeeded",
  failed: "failed",
  cancelled: "cancelled",
} as const;

/** The node statuses the canvas draws (design handoff, status palette). */
export const NODE_STATUS = {
  queued: "queued",
  running: "running",
  succeeded: "succeeded",
  cached: "cached",
  failed: "failed",
  waitingHuman: "waiting-human",
  stale: "stale",
  skipped: "skipped",
} as const;
