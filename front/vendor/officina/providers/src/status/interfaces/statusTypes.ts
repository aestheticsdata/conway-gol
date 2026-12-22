// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { LoadProgress } from "@providers/browser/interfaces/browserTypes";
import type { ProviderKind } from "@providers/router/interfaces/routerTypes";

/** What the top bar's provider block shows (design: provider switch, model chip, VRAM meter, tok/s). */
export interface ProviderStatus {
  provider: ProviderKind;
  model?: string | undefined;
  loaded: boolean;
  progress?: LoadProgress | undefined;
  vramUsedMB?: number;
  vramTotalMB?: number;
  tokensPerSecond: number;
  /** A token arrived in the last half second: tok/s is drawn in the accent only then. */
  streaming: boolean;
}

export type StatusListener = () => void;
