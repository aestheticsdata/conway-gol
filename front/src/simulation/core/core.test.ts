import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fromCells, toCells } from "./cells";
import { PATTERN_KIND } from "./constants";
import { measure } from "./measure";
import { step } from "./step";

/** Reads a drawing: `#` is a live cell, a space a new row. */
function draw(rows: string) {
  return toCells(rows.split(" ").map((row) => [...row].map((mark) => (mark === "#" ? 1 : 0))));
}

const PULSAR = [
  "..###...###..",
  ".............",
  "#....#.#....#",
  "#....#.#....#",
  "#....#.#....#",
  "..###...###..",
  ".............",
  "..###...###..",
  "#....#.#....#",
  "#....#.#....#",
  "#....#.#....#",
  ".............",
  "..###...###..",
].join(" ");

describe("measure", () => {
  it.each([
    ["block", "## ##"],
    ["beehive", ".##. #..# .##."],
  ])("calls the %s a still life", (_name, rows) => {
    expect(measure(draw(rows))).toMatchObject({ kind: PATTERN_KIND.stillLife, period: 1, stableAfter: 0 });
  });

  it("finds the period of the blinker and the pulsar", () => {
    expect(measure(draw("###"))).toMatchObject({ kind: PATTERN_KIND.oscillator, period: 2, displacement: [0, 0] });
    expect(measure(draw(PULSAR))).toMatchObject({
      kind: PATTERN_KIND.oscillator,
      period: 3,
      population: 48,
      boundingBox: { width: 13, height: 13 },
    });
  });

  it("follows a glider one cell down and right every four generations", () => {
    expect(measure(draw(".#. ..# ###"))).toMatchObject({
      kind: PATTERN_KIND.spaceship,
      period: 4,
      stableAfter: 0,
      displacement: [1, 1],
    });
  });

  it("dates the end of the diehard", () => {
    expect(measure(draw("......#. ##...... .#...###"))).toMatchObject({
      kind: PATTERN_KIND.dies,
      period: null,
      stableAfter: 130,
    });
  });

  it("gives up on the R-pentomino at the cap", () => {
    expect(measure(draw(".## ##. .#."), { maxGenerations: 200 })).toMatchObject({
      kind: PATTERN_KIND.chaotic,
      period: null,
      stableAfter: null,
    });
  });

  it("says when a pattern only settles later", () => {
    // Three cells in an L become a block at the next generation.
    expect(measure(draw("## #."))).toMatchObject({ kind: PATTERN_KIND.stillLife, stableAfter: 1, population: 3 });
  });

  it("calls an empty pattern dead from the start", () => {
    expect(measure([])).toMatchObject({ kind: PATTERN_KIND.dies, stableAfter: 0, population: 0 });
  });
});

describe("step and cells", () => {
  it("does not wrap: a blinker at negative coordinates turns in place", () => {
    const next = step([
      [-1, 0],
      [0, 0],
      [1, 0],
    ]);
    expect([...next].sort((a, b) => a[1] - b[1])).toEqual([
      [0, -1],
      [0, 0],
      [0, 1],
    ]);
  });

  it("goes from cells to the tight grid and back", () => {
    const grid = [
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 1],
    ];
    expect(fromCells(toCells(grid))).toEqual(grid);
    expect(fromCells([[-4, 7]])).toEqual([[1]]);
  });
});

describe("the core stands alone", () => {
  it("imports nothing outside its own folder", () => {
    const folder = new URL("./", import.meta.url);
    const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter(
      (file) => file.endsWith(".ts") && !file.endsWith(".test.ts"),
    );
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const specifiers = [...readFileSync(new URL(file, folder), "utf8").matchAll(/from "([^"]+)"/g)].map(
        ([, specifier]) => new URL(specifier, new URL(file, folder)).href,
      );
      for (const resolved of specifiers) expect(resolved.startsWith(folder.href), `${file} → ${resolved}`).toBe(true);
    }
  });
});
