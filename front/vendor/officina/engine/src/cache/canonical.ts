// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// Canonical JSON and SHA-256: the two primitives content addressing rests on. Canonical means object
// keys sorted and `undefined` dropped, so two values that are equal as data hash the same however
// they were built.
//
// A live run's node outputs are megabytes (a sample's batch summaries), hashed on the main thread
// (ODX-12: no main-thread stall over 50 ms), and rebuilding a sorted copy of every object was most of
// the time. So a part that is already canonical is kept as it is, and only what is not is copied:
// JSON.stringify writes an object's array-index keys first, in numeric order, then the others in
// their order, drops `undefined`, functions and symbols from objects and writes `null` for them in
// arrays; so an object whose other keys are already sorted, with no `toJSON`, writes the same text as
// its sorted copy, and so does a typed array. The text is exactly the sorted copy's, stringified.

/** A key JSON.stringify writes before the others, in numeric order: a canonical array index. */
const ARRAY_INDEX = /^(?:0|[1-9]\d*)$/;
const MAX_INDEX = 4_294_967_294;
const DIGIT_0 = 48;
const DIGIT_9 = 57;

function isIndex(key: string) {
  const first = key.charCodeAt(0);
  return first >= DIGIT_0 && first <= DIGIT_9 && ARRAY_INDEX.test(key) && Number(key) <= MAX_INDEX;
}

const byCodeUnits = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const PROTO = "__proto__";

/** The copy with its keys sorted and `undefined` dropped (a `__proto__` key stays a plain key). */
function sortedCopy(value: object): object {
  const record = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort(byCodeUnits)) {
    const entry = record[key];
    if (entry === undefined) continue;
    if (key === PROTO)
      Object.defineProperty(copy, key, {
        value: normalise(entry),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    else copy[key] = normalise(entry);
  }
  return copy;
}

/** Plain data JSON.stringify writes as the sorted copy would be written, if its keys are in order. */
const plain = (value: object) =>
  typeof (value as { toJSON?: unknown }).toJSON !== "function" &&
  !(value instanceof Number || value instanceof String || value instanceof Boolean);

/** The value to stringify: `value` itself where it is canonical already, a copy only of what is not. */
function normalise(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  // A typed array writes its indexes in order, as its sorted copy does: no copy (they are most of a run's bytes).
  if (ArrayBuffer.isView(value)) return value;
  if (Array.isArray(value)) {
    let copy: unknown[] | undefined;
    for (let at = 0; at < value.length; at++) {
      const item = value[at];
      const next = item === undefined ? null : normalise(item);
      if (next === item || item === undefined) continue;
      copy ??= value.slice();
      copy[at] = next;
    }
    return copy ?? value;
  }
  if (!plain(value)) return sortedCopy(value);
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  let sorted = true;
  let previous: string | undefined;
  for (const key of keys) {
    if (isIndex(key)) continue;
    if (previous !== undefined && previous > key) {
      sorted = false;
      break;
    }
    previous = key;
  }
  if (!sorted) return sortedCopy(value);
  let copy: Record<string, unknown> | undefined;
  for (const key of keys) {
    const entry = record[key];
    const next = normalise(entry);
    if (next !== entry) {
      copy ??= { ...record };
      copy[key] = next;
    }
  }
  return copy ?? value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalise(value));
}

export async function sha256(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hashOf(value: unknown) {
  return sha256(canonicalJson(value));
}

/** Hashes are shown truncated to 7 characters everywhere in the UI (design rule 5). */
export function shortHash(hash: string) {
  return hash.slice(0, 7);
}
