// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { replayLog } from "@engine/events/reduce";

import type { RunEvent } from "@engine/events/interfaces/eventTypes";
import type { RunSummary } from "@engine/store/interfaces/storeTypes";

export function summarizeRun(events: RunEvent[]): RunSummary {
  const state = replayLog(events);
  const pipeline = state.versions[state.currentVersion];
  return {
    runId: state.runId,
    ...(state.parentRunId ? { parentRunId: state.parentRunId } : {}),
    pipelineId: pipeline?.id ?? "",
    pipelineName: pipeline?.name ?? "",
    status: state.status,
    startedAt: state.startedAt,
    ...(state.finishedAt !== undefined ? { finishedAt: state.finishedAt } : {}),
    eventCount: state.eventCount,
  };
}

/** Newest first, the order the library's runs list shows. */
export function byNewest(a: RunSummary, b: RunSummary) {
  return b.startedAt - a.startedAt || (a.runId < b.runId ? 1 : -1);
}
