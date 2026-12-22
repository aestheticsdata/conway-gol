import type { LIVE_REFUSAL } from "@forge/runtime/liveModel";

export type LiveRefusal = (typeof LIVE_REFUSAL)[keyof typeof LIVE_REFUSAL];

export interface LiveModelChoice {
  id: string;
  name: string;
  /** Download size, estimated from the parameter count. */
  sizeGB: number;
}
