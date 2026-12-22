// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/** A node's progress events are at least this far apart, by the engine's clock. */
export const PROGRESS_THROTTLE_MS = 100;

export const READINESS = { ready: "ready", wait: "wait", skip: "skip" } as const;

/**
 * A JSON answer that comes back incomplete (cut at the token limit, a small local model's usual failure)
 * is asked again: `asks` tries in all, each with `tokenGrowth` times the room, the next seed and a
 * little more temperature, since at temperature 0 the same question gives the same answer. Bounded: a
 * model that loops would otherwise hold the GPU for ever.
 */
export const JSON_REASK = { asks: 3, tokenGrowth: 2, temperatureStep: 0.2 } as const;
