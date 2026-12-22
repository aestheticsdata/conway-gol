import type { SeenState } from "./interfaces/historyTypes";

const FNV_OFFSET = 2166136261;
const FNV_PRIME = 16777619;

function hashWords(words: Uint32Array) {
  let hash = FNV_OFFSET;
  for (let index = 0; index < words.length; index++) {
    hash ^= words[index];
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash;
}

export function sameWords(left: Uint32Array, right: Uint32Array) {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

/**
 * The states a run has been through, to tell when one comes back: that is a cycle. States are words, so
 * the same detection serves the app's packed grid and the shapes `measure` compares.
 */
export class StateHistory {
  private readonly _seen = new Map<number, SeenState[]>();

  public clear() {
    this._seen.clear();
  }

  public remember(generation: number, words: Uint32Array) {
    const hash = hashWords(words);
    const bucket = this._seen.get(hash);
    if (bucket) bucket.push({ generation, words });
    else this._seen.set(hash, [{ generation, words }]);
  }

  /** The first generation that had this exact state, or null. */
  public find(words: Uint32Array) {
    const match = this._seen.get(hashWords(words))?.find((seen) => sameWords(seen.words, words));
    return match ? match.generation : null;
  }
}
