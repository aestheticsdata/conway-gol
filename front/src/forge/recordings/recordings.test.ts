import { FORGE_MODEL, FORGE_OUTCOME } from "@forge/constants";
import { createForgeEngine } from "@forge/createForgeEngine";
import { FORGE_EXAMPLES, findExample } from "@forge/examples";
import { patternForgePipeline } from "@forge/pipeline";
import { RECORDINGS } from "@forge/recordings";
import { NO_PROGRESS, nextProgress } from "@forge/runtime/progress";
import { EVENT, NODE_FLAG } from "@officina/engine";
import { ReplayProvider } from "@officina/providers";
import { QuickJsRunner } from "@officina/sandbox";
import { describe, expect, it } from "vitest";

const OUTCOMES = {
  "a still life": { outcome: FORGE_OUTCOME.succeeded, attempts: 1 },
  "a small oscillator with period 2": { outcome: FORGE_OUTCOME.succeeded, attempts: 2 },
  "a small still life with 4 cells": { outcome: FORGE_OUTCOME.succeeded, attempts: 2 },
  "a glider": { outcome: FORGE_OUTCOME.exhausted, attempts: 5 },
} as const;

/** Replays a request with no pauses, on the real pipeline and sandbox. */
async function replay(request: string) {
  const provider = new ReplayProvider({ recordings: RECORDINGS, sleep: async () => {} });
  const engine = createForgeEngine(provider, new QuickJsRunner());
  const run = engine.startRun({ pipeline: patternForgePipeline(FORGE_MODEL), inputs: { request } });
  await engine.whenFinished(run);
  const events = engine.getEvents(run);
  const read = (ref: { id: string }) => engine.getArtifact(run, ref.id)?.value;
  return { events, progress: events.reduce((progress, event) => nextProgress(progress, event, read), NO_PROGRESS) };
}

describe("the recordings", () => {
  it.each(FORGE_EXAMPLES)("replays %s exactly as it was recorded", async (request) => {
    const { events, progress } = await replay(request);
    expect(progress.error).toBeUndefined();
    expect(progress.outcome).toBe(OUTCOMES[request].outcome);
    expect(progress.attempts).toHaveLength(OUTCOMES[request].attempts);
    // An approximate answer means a prompt changed since the recording: record again.
    const approximate = events.filter(
      (event) => event.type === EVENT.nodeSucceeded && event.flags?.includes(NODE_FLAG.approximateReplay),
    );
    expect(approximate).toEqual([]);
  });

  it("knows an example however it is typed, and nothing else", () => {
    expect(findExample("  A  Still life ")).toBe("a still life");
    expect(findExample("a still life with wings")).toBeUndefined();
  });
});
