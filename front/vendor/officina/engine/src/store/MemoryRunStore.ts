// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { byNewest, summarizeRun } from "@engine/store/summarize";

import type { Artifact, RunEvent } from "@engine/events/interfaces/eventTypes";
import type { CacheEntry, RunStore } from "@engine/store/interfaces/storeTypes";

/** For tests and for Replay mode's throwaway runs. Values are copied in and out, as a real store would. */
export class MemoryRunStore implements RunStore {
  private readonly runs = new Map<string, RunEvent[]>();
  private readonly artifacts = new Map<string, Artifact>();
  private readonly cache = new Map<string, CacheEntry>();

  public async append(event: RunEvent) {
    const log = this.runs.get(event.runId) ?? [];
    if (event.seq !== log.length) throw new Error(`run ${event.runId}: expected event ${log.length}, got ${event.seq}`);
    log.push(structuredClone(event));
    this.runs.set(event.runId, log);
  }

  public async loadRun(runId: string) {
    return structuredClone(this.runs.get(runId) ?? []);
  }

  public async listRuns() {
    return [...this.runs.values()].map(summarizeRun).sort(byNewest);
  }

  public async putArtifact(artifact: Artifact) {
    this.artifacts.set(artifact.id, structuredClone(artifact));
  }

  public async getArtifact(id: string) {
    const artifact = this.artifacts.get(id);
    return artifact ? structuredClone(artifact) : undefined;
  }

  public async putCacheEntry(entry: CacheEntry) {
    this.cache.set(entry.key, structuredClone(entry));
  }

  public async getCacheEntry(key: string) {
    const entry = this.cache.get(key);
    return entry ? structuredClone(entry) : undefined;
  }
}
