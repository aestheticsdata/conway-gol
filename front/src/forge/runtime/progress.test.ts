import { FORGE_NODE, FORGE_OUTCOME, STEP_STATUS } from "@forge/constants";
import { NO_PROGRESS, nextProgress } from "@forge/runtime/progress";
import { EVENT, RUN_STATUS } from "@officina/engine";
import { describe, expect, it } from "vitest";

import type { RunEvent } from "@officina/engine";

const PLAN = { kind: "oscillator", period: 2, maxWidth: 5, maxHeight: 5, maxCells: 9, notes: "" };

/** Only the fields the mapping reads: the engine's envelope (ids, times) plays no part in it. */
function event(fields: Record<string, unknown>) {
  return fields as unknown as RunEvent;
}

function started(nodeId: string) {
  return event({ type: EVENT.nodeStarted, nodeId });
}

function verdict(nodeId: string, reasons: string[]) {
  return event({ type: EVENT.gateVerdict, nodeId, verdict: { pass: reasons.length === 0, reasons } });
}

function progressAfter(...events: RunEvent[]) {
  return events.reduce((progress, next) => nextProgress(progress, next, () => PLAN), NO_PROGRESS);
}

const PLANNED = [
  started(FORGE_NODE.planner),
  event({ type: EVENT.nodeSucceeded, nodeId: FORGE_NODE.planner, outputs: { out: { id: "plan" } } }),
];
const WRITTEN = [
  started(FORGE_NODE.generator),
  event({ type: EVENT.tokenStreamed, nodeId: FORGE_NODE.generator, text: "function " }),
  event({ type: EVENT.tokenStreamed, nodeId: FORGE_NODE.generator, text: "pattern" }),
  event({ type: EVENT.nodeSucceeded, nodeId: FORGE_NODE.generator, outputs: {} }),
];

describe("the progress of a forge run", () => {
  it("shows the plan, then the code as it streams", () => {
    const progress = progressAfter(...PLANNED, ...WRITTEN);
    expect(progress.plan).toEqual(PLAN);
    expect(progress.attempts).toEqual([{ number: 1, code: "function pattern", reasons: [] }]);
    expect(progress.steps).toMatchObject({ planner: STEP_STATUS.done, generator: STEP_STATUS.done });
  });

  it("marks a refused simulation, then starts the next attempt over", () => {
    const refused = [...PLANNED, ...WRITTEN, verdict(FORGE_NODE.rules, []), verdict(FORGE_NODE.simulate, ["period 1"])];
    expect(progressAfter(...refused).steps.simulate).toBe(STEP_STATUS.refused);
    const again = progressAfter(...refused, started(FORGE_NODE.generator));
    expect(again.attempts.map(({ number, passed }) => [number, passed])).toEqual([
      [1, false],
      [2, undefined],
    ]);
    expect(again.steps).toEqual({
      planner: STEP_STATUS.done,
      generator: STEP_STATUS.running,
      rules: STEP_STATUS.waiting,
      simulate: STEP_STATUS.waiting,
    });
  });

  it("says the simulation did not run when the rules refused the code", () => {
    const progress = progressAfter(...WRITTEN, verdict(FORGE_NODE.rules, ["no"]), verdict(FORGE_NODE.simulate, ["no"]));
    expect(progress.steps).toMatchObject({ rules: STEP_STATUS.refused, simulate: STEP_STATUS.skipped });
    expect(progress.attempts[0]).toMatchObject({ passed: false, reasons: ["no"] });
  });

  it("tells the ways a run ends apart", () => {
    const finished = (status: string) => event({ type: EVENT.runFinished, status });
    const broke = (nodeId: string) => event({ type: EVENT.nodeFailed, nodeId, error: "broken", aborted: false });
    expect(progressAfter(finished(RUN_STATUS.succeeded)).outcome).toBe(FORGE_OUTCOME.succeeded);
    expect(progressAfter(finished(RUN_STATUS.cancelled)).outcome).toBe(FORGE_OUTCOME.stopped);
    expect(progressAfter(broke(FORGE_NODE.giveUp), finished(RUN_STATUS.failed))).toMatchObject({
      outcome: FORGE_OUTCOME.exhausted,
    });
    expect(progressAfter(broke(FORGE_NODE.planner), finished(RUN_STATUS.failed))).toMatchObject({
      outcome: FORGE_OUTCOME.failed,
      error: "broken",
      steps: { planner: STEP_STATUS.failed },
    });
  });
});
