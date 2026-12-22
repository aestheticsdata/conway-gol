import type { LiveModelChoice } from "@forge/interfaces/liveTypes";
import type { ModelLoad } from "@forge/interfaces/loadTypes";
import type { ForgeProgress } from "@forge/interfaces/progressTypes";
import type { LIVE_STATE } from "@ui/controls/forge/constants";

export type LiveState =
  | { kind: typeof LIVE_STATE.checking }
  | { kind: typeof LIVE_STATE.unavailable; reason: string }
  | { kind: typeof LIVE_STATE.replay }
  | { kind: typeof LIVE_STATE.choosing; models: LiveModelChoice[] }
  | { kind: typeof LIVE_STATE.loading; load: ModelLoad }
  | { kind: typeof LIVE_STATE.live; name: string };

export interface ForgePanelOptions {
  root: ParentNode;
  onForge: (request: string) => void;
  onStop: () => void;
  onSelectAttempt: (number: number) => void;
  onSendToDrawing: () => void;
  onGoLive: () => void;
  onLoadModel: (id: string) => void;
  onGoReplay: () => void;
}

export interface ForgePanelView {
  progress: ForgeProgress | undefined;
  /** Whether the run on screen is a recording, whatever has gone live since. */
  recorded: boolean;
  /** The attempt whose code and pattern are shown. */
  selected: number | undefined;
}
