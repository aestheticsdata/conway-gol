// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { PROVIDER } from "@providers/router/constants";

import type { ProviderKind } from "@providers/router/interfaces/routerTypes";
import type { ProviderStatus, StatusListener } from "@providers/status/interfaces/statusTypes";

const WINDOW_MS = 2000;
const STREAMING_MS = 500;

// An external store for the ProviderBar (subscribe / getSnapshot, as useSyncExternalStore wants).
// Tokens/s is counted over the last two seconds; the snapshot is a new object only when it changes.
export class ProviderStatusStore {
  private readonly listeners = new Set<StatusListener>();
  private readonly now: () => number;
  private tokenTimes: number[] = [];
  private snapshot: ProviderStatus;

  constructor(provider: ProviderKind, now: () => number = () => performance.now()) {
    this.now = now;
    this.snapshot = { provider, loaded: provider === PROVIDER.replay, tokensPerSecond: 0, streaming: false };
  }

  public subscribe = (listener: StatusListener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = () => this.snapshot;

  public update(change: Partial<ProviderStatus>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.emit();
  }

  public recordToken() {
    this.tokenTimes.push(this.now());
    this.tick();
  }

  /** Recomputes tokens/s and the streaming flag; call on a timer while a run is in flight. */
  public tick() {
    const now = this.now();
    this.tokenTimes = this.tokenTimes.filter((time) => now - time <= WINDOW_MS);
    const last = this.tokenTimes.at(-1);
    const tokensPerSecond = Math.round((this.tokenTimes.length / (WINDOW_MS / 1000)) * 10) / 10;
    const streaming = last !== undefined && now - last <= STREAMING_MS;
    if (tokensPerSecond === this.snapshot.tokensPerSecond && streaming === this.snapshot.streaming) return;
    this.snapshot = { ...this.snapshot, tokensPerSecond, streaming };
    this.emit();
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }
}
