import { CELL_STATE } from "@cell/constants";
import { boundsOf } from "@core/cells";
import { GRID_COLS, GRID_ROWS } from "@grid/constants";

import type { LiveCell } from "@core/interfaces/coreTypes";

/** A full board with the cells in its middle. A pattern wider than the board wraps, as the board does. */
export function placeOnGrid(cells: readonly LiveCell[]) {
  const { minX, minY, width, height } = boundsOf(cells);
  const left = Math.floor((GRID_COLS - width) / 2) - minX;
  const top = Math.floor((GRID_ROWS - height) / 2) - minY;
  const grid = Array.from({ length: GRID_ROWS }, () => new Array<number>(GRID_COLS).fill(CELL_STATE.DEAD));
  for (const [x, y] of cells) {
    const row = (((y + top) % GRID_ROWS) + GRID_ROWS) % GRID_ROWS;
    const col = (((x + left) % GRID_COLS) + GRID_COLS) % GRID_COLS;
    grid[row][col] = CELL_STATE.ALIVE;
  }
  return grid;
}
