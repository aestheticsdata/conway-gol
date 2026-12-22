import type { BoundingBox, LiveCell } from "./interfaces/coreTypes";

const DEAD = 0;
const ALIVE = 1;

export function boundsOf(cells: readonly LiveCell[]): BoundingBox {
  if (cells.length === 0) return { minX: 0, minY: 0, width: 0, height: 0 };
  let [minX, minY] = cells[0];
  let [maxX, maxY] = cells[0];
  for (const [x, y] of cells) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** The smallest grid of 0s and 1s holding the cells, the layout `.hxf` files use. */
export function fromCells(cells: readonly LiveCell[]) {
  const { minX, minY, width, height } = boundsOf(cells);
  const grid = Array.from({ length: height }, () => new Array(width).fill(DEAD) as number[]);
  for (const [x, y] of cells) grid[y - minY][x - minX] = ALIVE;
  return grid;
}

export function toCells(grid: readonly (readonly number[])[]) {
  const cells: LiveCell[] = [];
  grid.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value === ALIVE) cells.push([x, y]);
    });
  });
  return cells;
}
