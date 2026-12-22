import { toCells } from "@core/cells";
import { GRID_CENTER_COL, GRID_CENTER_ROW } from "@grid/constants";
import { sendToDrawing, takeForDrawing } from "@simulation/forge/drawingHandover";
import { placeOnGrid } from "@simulation/forge/placeOnGrid";
import { describe, expect, it } from "vitest";

describe("a forged pattern on the board", () => {
  it("lands in the middle, wherever it was drawn", () => {
    const grid = placeOnGrid([
      [-7, 90],
      [-6, 90],
      [-5, 90],
    ]);
    expect(toCells(grid)).toEqual([
      [GRID_CENTER_COL - 1, GRID_CENTER_ROW],
      [GRID_CENTER_COL, GRID_CENTER_ROW],
      [GRID_CENTER_COL + 1, GRID_CENTER_ROW],
    ]);
  });

  it("is handed to Drawing once", () => {
    const grid = [[1]];
    sendToDrawing(grid);
    expect(takeForDrawing()).toBe(grid);
    expect(takeForDrawing()).toBeNull();
  });
});
