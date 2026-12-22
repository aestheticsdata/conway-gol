export interface SeenState {
  generation: number;
  words: Uint32Array;
}

export interface StateHistory {
  clear(): void;
  remember(generation: number, words: Uint32Array): void;
  /** The first generation that had this exact state, or null. */
  find(words: Uint32Array): number | null;
}
