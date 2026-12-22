import type { LiveCell } from "./interfaces/coreTypes";

const KEY_OFFSET = 32768;
const KEY_SPAN = 65536;

function cellKey(x: number, y: number) {
  return (x + KEY_OFFSET) * KEY_SPAN + (y + KEY_OFFSET);
}

function cellOfKey(key: number): LiveCell {
  return [Math.floor(key / KEY_SPAN) - KEY_OFFSET, (key % KEY_SPAN) - KEY_OFFSET];
}

/**
 * One generation of Conway's rules on an unbounded plane. The app's grid is a torus; here nothing
 * wraps, so a spaceship keeps going instead of meeting its own tail.
 */
export function step(cells: readonly LiveCell[]) {
  const alive = new Set<number>();
  for (const [x, y] of cells) alive.add(cellKey(x, y));
  const neighbours = new Map<number, number>();
  for (const key of alive) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const near = key + dx * KEY_SPAN + dy;
        neighbours.set(near, (neighbours.get(near) ?? 0) + 1);
      }
    }
  }
  const next: LiveCell[] = [];
  neighbours.forEach((count, key) => {
    if (count === 3 || (count === 2 && alive.has(key))) next.push(cellOfKey(key));
  });
  return next;
}
