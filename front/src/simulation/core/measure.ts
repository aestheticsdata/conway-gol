import { boundsOf } from "./cells";
import { DEFAULT_MAX_GENERATIONS, PATTERN_KIND } from "./constants";
import { createStateHistory } from "./stateHistory";
import { step } from "./step";

import type { BoundingBox, LiveCell, MeasureOptions, PatternMeasurement } from "./interfaces/coreTypes";

const STAYS_PUT: LiveCell = [0, 0];
const ROW_SPAN = 65536;

/** The cells relative to their own box, in order: two phases of a moving shape give the same words. */
function shapeWords(cells: readonly LiveCell[], box: BoundingBox) {
  return Uint32Array.from(cells, ([x, y]) => (y - box.minY) * ROW_SPAN + (x - box.minX)).sort();
}

function kindOf(period: number, displacement: LiveCell) {
  if (displacement[0] !== 0 || displacement[1] !== 0) return PATTERN_KIND.spaceship;
  return period === 1 ? PATTERN_KIND.stillLife : PATTERN_KIND.oscillator;
}

/** Runs a pattern alone on an unbounded plane and says what it is. */
export function measure(cells: readonly LiveCell[], options: MeasureOptions = {}): PatternMeasurement {
  const maxGenerations = options.maxGenerations ?? DEFAULT_MAX_GENERATIONS;
  const boundingBox = boundsOf(cells);
  const population = new Set(cells.map(([x, y]) => `${x},${y}`)).size;
  const given = { population, boundingBox };
  const history = createStateHistory();
  const boxes: BoundingBox[] = [];
  let current = cells;

  for (let generation = 0; generation <= maxGenerations; generation++) {
    if (current.length === 0) {
      return { kind: PATTERN_KIND.dies, period: null, stableAfter: generation, displacement: STAYS_PUT, ...given };
    }
    const box = boundsOf(current);
    const words = shapeWords(current, box);
    const seenAt = history.find(words);
    if (seenAt !== null) {
      const period = generation - seenAt;
      const displacement: LiveCell = [box.minX - boxes[seenAt].minX, box.minY - boxes[seenAt].minY];
      return { kind: kindOf(period, displacement), period, stableAfter: seenAt, displacement, ...given };
    }
    history.remember(generation, words);
    boxes.push(box);
    current = step(current);
  }

  return { kind: PATTERN_KIND.chaotic, period: null, stableAfter: null, displacement: STAYS_PUT, ...given };
}
