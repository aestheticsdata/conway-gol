import { createStateHistory, sameWords } from "@core/stateHistory";

export type PlaybackTelemetrySnapshot = {
  stableAfter: number | null;
  cyclePeriod: number | null;
};

export default class PlaybackTelemetryTracker {
  private _stableAfter: number | null = null;
  private _cyclePeriod: number | null = null;
  private readonly _seenStates = createStateHistory();
  private _previousPackedState: Uint32Array | null = null;

  public get stableAfter(): number | null {
    return this._stableAfter;
  }

  public get cyclePeriod(): number | null {
    return this._cyclePeriod;
  }

  public reset(): void {
    this._stableAfter = null;
    this._cyclePeriod = null;
    this._seenStates.clear();
    this._previousPackedState = null;
  }

  public observe(iteration: number, state: Uint8Array, changedCells: number | null): PlaybackTelemetrySnapshot {
    const packedState = this._packState(state);

    if (changedCells === null) {
      this.reset();
      this._seenStates.remember(iteration, packedState);
      this._previousPackedState = packedState;
      return this.snapshot();
    }

    if (
      this._stableAfter === null &&
      this._previousPackedState !== null &&
      sameWords(this._previousPackedState, packedState)
    ) {
      this._stableAfter = Math.max(0, iteration - 1);
      this._previousPackedState = packedState;
      return this.snapshot();
    }

    if (this._cyclePeriod === null) {
      const cycleDetectedAtIteration = this._seenStates.find(packedState);
      if (cycleDetectedAtIteration !== null) {
        this._cyclePeriod = iteration - cycleDetectedAtIteration;
        this._previousPackedState = packedState;
        return this.snapshot();
      }
    }

    this._seenStates.remember(iteration, packedState);
    this._previousPackedState = packedState;
    return this.snapshot();
  }

  public snapshot(): PlaybackTelemetrySnapshot {
    return {
      stableAfter: this._stableAfter,
      cyclePeriod: this._cyclePeriod,
    };
  }

  private _packState(state: Uint8Array): Uint32Array {
    const packed = new Uint32Array(Math.ceil(state.length / 32));
    for (let index = 0; index < state.length; index++) {
      if (state[index] === 0) {
        continue;
      }

      packed[index >>> 5] |= 1 << (index & 31);
    }
    return packed;
  }
}
