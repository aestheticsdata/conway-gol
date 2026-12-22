// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
export const TEST_STATUS = { passed: "passed", failed: "failed" } as const;

export const SOURCE_LANGUAGE = { ts: "ts", js: "js" } as const;

export const DEFAULT_LIMITS = {
  timeoutMs: 2000,
  memoryBytes: 32 * 1024 * 1024,
  stackBytes: 512 * 1024,
} as const;
