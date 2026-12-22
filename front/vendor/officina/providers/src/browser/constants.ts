// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/** Messages between the BrowserProvider (main thread) and the inference worker. */
export const TO_WORKER = { load: "load", chat: "chat", embed: "embed", abort: "abort", unload: "unload" } as const;

/** A weight shard, by its URL: the files WebLLM counts in its own megabytes. */
export const WEIGHT_URL = /params_shard_/;

/** The byte meter hands its count over this often (ms), not once per chunk. */
export const METER_FLUSH_MS = 100;

export const FROM_WORKER = {
  progress: "progress",
  bytes: "bytes",
  token: "token",
  final: "final",
  result: "result",
  error: "error",
} as const;
