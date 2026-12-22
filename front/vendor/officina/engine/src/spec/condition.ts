// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { canonicalJson } from "@engine/cache/canonical";

import type { Condition } from "@engine/spec/interfaces/specTypes";

/** The value at a dotted path ("" is the value itself); undefined when any step is missing. */
export function valueAt(value: unknown, path: string) {
  if (path === "") return value;
  let current: unknown = value;
  for (const key of path.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

export function conditionHolds(condition: Condition | undefined, value: unknown) {
  if (!condition) return true;
  return canonicalJson(valueAt(value, condition.path)) === canonicalJson(condition.equals);
}
