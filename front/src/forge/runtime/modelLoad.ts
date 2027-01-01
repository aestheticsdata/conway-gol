import type { ModelLoad } from "@forge/interfaces/loadTypes";
import type { LoadProgress } from "@officina/providers";

export const LOAD_PHASE = {
  /** Nothing has come in yet. */
  preparing: "preparing",
  downloading: "downloading",
  /** The weights are on this machine and go to the GPU. */
  starting: "starting",
} as const;

export const NO_LOAD: ModelLoad = { phase: LOAD_PHASE.preparing, fraction: 0, bytes: 0 };

/** How WebLLM words a report on a download; the version is pinned in package.json. */
const DOWNLOAD_REPORT = /^Fetching param cache/;

const BYTES_PER_GB = 1e9;
/** The size is an estimate: the bytes alone never call a download complete. */
const MAX_ESTIMATE = 0.99;

/** The load after more bytes. WebLLM reports whole files only, so between two reports the bytes move the bar. */
export function withBytes(load: ModelLoad, received: number, sizeGB: number): ModelLoad {
  // The last count can arrive after the weights have started going to the GPU.
  if (load.phase === LOAD_PHASE.starting) return load;
  const bytes = load.bytes + received;
  const estimate = Math.min(MAX_ESTIMATE, bytes / (sizeGB * BYTES_PER_GB));
  return { phase: LOAD_PHASE.downloading, fraction: Math.max(load.fraction, estimate), bytes };
}

/**
 * The load after a WebLLM report. It counts the files twice, from 0 to 1 as they download, then again as
 * they go to the GPU, and only its text says which: a resumed download reports its cached files at once.
 */
export function withReport(load: ModelLoad, { fraction, text }: LoadProgress): ModelLoad {
  if (DOWNLOAD_REPORT.test(text)) {
    return { ...load, phase: LOAD_PHASE.downloading, fraction: Math.max(load.fraction, fraction) };
  }
  if (load.phase === LOAD_PHASE.preparing && fraction === 0) return load;
  return { ...load, phase: LOAD_PHASE.starting, fraction };
}
