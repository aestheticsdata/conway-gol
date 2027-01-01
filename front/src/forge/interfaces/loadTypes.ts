import type { LOAD_PHASE } from "@forge/runtime/modelLoad";

export type LoadPhase = (typeof LOAD_PHASE)[keyof typeof LOAD_PHASE];

/** Where the loading of a model stands. */
export interface ModelLoad {
  phase: LoadPhase;
  /** 0 to 1, within the phase. */
  fraction: number;
  /** Bytes of weights downloaded so far by this load. */
  bytes: number;
}
