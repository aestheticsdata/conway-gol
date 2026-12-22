import { measure } from "@core/measure";
import { step } from "@core/step";
import { judgePattern } from "@forge/judge";
import { readPlan } from "@forge/plan";
import { describe, expect, it } from "vitest";

import type { LiveCell } from "@core/interfaces/coreTypes";

const GLIDER: LiveCell[] = [
  [1, 0],
  [2, 1],
  [0, 2],
  [1, 2],
  [2, 2],
];
const ROOM = { maxWidth: 12, maxHeight: 12, maxCells: 40, notes: "" };

function judge(answer: object, cells: LiveCell[]) {
  return judgePattern(readPlan({ ...ROOM, ...answer }), { cells, measurement: measure(cells) });
}

describe("judging a pattern against its plan", () => {
  it("accepts a glider whichever way it flies", () => {
    expect(judge({ kind: "spaceship", period: 4, displacement: [1, -1] }, GLIDER)).toEqual([]);
  });

  it("says how the pattern differs", () => {
    expect(judge({ kind: "still-life" }, GLIDER)).toEqual(["is a spaceship, wanted a still life"]);
    expect(judge({ kind: "oscillator", period: 3 }, GLIDER)).toEqual(["period 4, wanted 3"]);
    expect(judge({ kind: "spaceship", displacement: [2, 0] }, GLIDER)).toEqual(["moves 1,1, wanted 2,0"]);
    expect(judge({ kind: "dies" }, GLIDER)).toEqual(["is a spaceship, wanted a pattern that dies"]);
  });

  it("measures it against the limits too", () => {
    const wide: LiveCell[] = [
      [0, 0],
      [13, 0],
    ];
    expect(judge({ kind: "still-life", maxWidth: 5, maxHeight: 5 }, wide)).toEqual([
      "dies at generation 1",
      "14×1, max 5×5",
    ]);
    expect(judge({ kind: "spaceship", maxCells: 4 }, GLIDER)).toEqual(["5 cells, max 4"]);
  });

  it("wants the shape itself, not one that becomes it", () => {
    const corner: LiveCell[] = [
      [0, 0],
      [1, 0],
      [0, 1],
    ];
    const pattern = { cells: corner, measurement: measure(corner), settled: step(corner) };
    expect(judgePattern(readPlan({ ...ROOM, kind: "still-life" }), pattern)).toEqual([
      "changes shape for 1 generation, then is a still life. Draw that shape:\n##\n##",
    ]);
    expect(judgePattern(readPlan({ ...ROOM, kind: "oscillator" }), pattern)).toEqual([
      "changes shape for 1 generation, then is a still life",
    ]);
  });
});

describe("reading a plan", () => {
  it("drops what means nothing for the kind and brings sizes in range", () => {
    expect(
      readPlan({ kind: "still-life", period: 1, displacement: [0, 0], maxWidth: 0, maxHeight: 900, maxCells: "four" }),
    ).toEqual({ kind: "still-life", maxWidth: 2, maxHeight: 40, maxCells: 40, notes: "" });
  });
});
