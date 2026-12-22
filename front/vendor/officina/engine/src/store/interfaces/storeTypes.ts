// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { Artifact, ArtifactRef, RunEvent, RunStatus } from "@engine/events/interfaces/eventTypes";

export interface RunSummary {
  runId: string;
  parentRunId?: string;
  pipelineId: string;
  pipelineName: string;
  status: RunStatus;
  startedAt: number;
  finishedAt?: number;
  eventCount: number;
}

export interface CacheEntry {
  key: string;
  outputs: Record<string, ArtifactRef>;
  /** The run and node that first produced it. */
  producedBy: { runId: string; nodeId: string };
  storedAt: number;
}

/** The persistence port: the engine writes through it and never knows what is behind it. */
export interface RunStore {
  append(event: RunEvent): Promise<void>;
  loadRun(runId: string): Promise<RunEvent[]>;
  listRuns(): Promise<RunSummary[]>;
  putArtifact(artifact: Artifact): Promise<void>;
  getArtifact(id: string): Promise<Artifact | undefined>;
  putCacheEntry(entry: CacheEntry): Promise<void>;
  getCacheEntry(key: string): Promise<CacheEntry | undefined>;
}
