/**
 * A pattern on its way to the Drawing screen. Changing mode builds a new workspace, so the grid waits here
 * between the two; it is taken once, and opening Drawing any other way finds nothing.
 */
let waiting: number[][] | null = null;

export function sendToDrawing(grid: number[][]) {
  waiting = grid;
}

export function takeForDrawing() {
  const grid = waiting;
  waiting = null;
  return grid;
}
