// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { byNewest, summarizeRun } from "@engine/store/summarize";

import type { Artifact, RunEvent } from "@engine/events/interfaces/eventTypes";
import type { CacheEntry, RunStore } from "@engine/store/interfaces/storeTypes";

// Runs, artifacts and cache entries in the browser's IndexedDB. Events are keyed [runId, seq], so a
// run's log reads back in order with one key range and a duplicate seq is refused by the database.

const VERSION = 1;
const STORE = { events: "events", artifacts: "artifacts", cache: "cache" } as const;

function request<T>(operation: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error);
  });
}

function done(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export class IndexedDbRunStore implements RunStore {
  private readonly name: string;
  private readonly factory: IDBFactory;
  private database: Promise<IDBDatabase> | undefined;

  constructor(name: string, factory: IDBFactory = indexedDB) {
    this.name = name;
    this.factory = factory;
  }

  public async append(event: RunEvent) {
    await this.write(STORE.events, (store) => store.add(event));
  }

  public async loadRun(runId: string) {
    const db = await this.open();
    const range = IDBKeyRange.bound([runId, 0], [runId, Number.MAX_SAFE_INTEGER]);
    return request(db.transaction(STORE.events).objectStore(STORE.events).getAll(range)) as Promise<RunEvent[]>;
  }

  public async listRuns() {
    const db = await this.open();
    const events = (await request(db.transaction(STORE.events).objectStore(STORE.events).getAll())) as RunEvent[];
    const runs = new Map<string, RunEvent[]>();
    for (const event of events) runs.set(event.runId, [...(runs.get(event.runId) ?? []), event]);
    return [...runs.values()].map(summarizeRun).sort(byNewest);
  }

  public async putArtifact(artifact: Artifact) {
    await this.write(STORE.artifacts, (store) => store.put(artifact));
  }

  public async getArtifact(id: string) {
    const db = await this.open();
    return (await request(db.transaction(STORE.artifacts).objectStore(STORE.artifacts).get(id))) as
      | Artifact
      | undefined;
  }

  public async putCacheEntry(entry: CacheEntry) {
    await this.write(STORE.cache, (store) => store.put(entry));
  }

  public async getCacheEntry(key: string) {
    const db = await this.open();
    return (await request(db.transaction(STORE.cache).objectStore(STORE.cache).get(key))) as CacheEntry | undefined;
  }

  public async close() {
    if (this.database) (await this.database).close();
    this.database = undefined;
  }

  private async write(name: string, operation: (store: IDBObjectStore) => IDBRequest) {
    const db = await this.open();
    const transaction = db.transaction(name, "readwrite");
    operation(transaction.objectStore(name));
    await done(transaction);
  }

  private open() {
    this.database ??= new Promise((resolve, reject) => {
      const opening = this.factory.open(this.name, VERSION);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        db.createObjectStore(STORE.events, { keyPath: ["runId", "seq"] });
        db.createObjectStore(STORE.artifacts, { keyPath: "id" });
        db.createObjectStore(STORE.cache, { keyPath: "key" });
      };
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    return this.database;
  }
}
