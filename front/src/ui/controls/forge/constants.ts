/** Where the answers come from, and what stands between the visitor and a model in the tab. */
export const LIVE_STATE = {
  checking: "checking",
  unavailable: "unavailable",
  replay: "replay",
  choosing: "choosing",
  loading: "loading",
  live: "live",
} as const;

export const MAX_REQUEST_LENGTH = 200;
