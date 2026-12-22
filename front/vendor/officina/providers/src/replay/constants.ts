// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/** Playback speeds the ProviderBar offers. Infinity plays every token at once. */
export const REPLAY_SPEED = { real: 1, fast: 4, instant: Number.POSITIVE_INFINITY } as const;

/**
 * The shortest wait between replayed tokens: shorter delays are added up and slept once they reach it (about a
 * frame), so a fast replay keeps its total time without a timer per token (a browser floors each one at a few ms).
 */
export const REPLAY_MIN_SLEEP_MS = 16;

/** The `name` of the error Replay throws when it has no answer to serve (a node, or an item, nobody recorded). */
export const REPLAY_MISS_ERROR = "ReplayMissError";
