import type { PATTERN_KIND } from "../constants";

export type PatternKind = (typeof PATTERN_KIND)[keyof typeof PATTERN_KIND];

/** A live cell on an unbounded plane: `[x, y]`, y pointing down. */
export type LiveCell = readonly [x: number, y: number];

export interface BoundingBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export interface MeasureOptions {
  maxGenerations?: number;
}

export interface PatternMeasurement {
  kind: PatternKind;
  /** Generations before the shape comes back; null when it never does (it dies, or is chaotic). */
  period: number | null;
  /** First generation of the final behaviour: 0 when it is there from the start, null when chaotic. */
  stableAfter: number | null;
  /** How far the shape has moved after one period. */
  displacement: LiveCell;
  /** Live cells of the pattern as given. */
  population: number;
  /** Box around the pattern as given. */
  boundingBox: BoundingBox;
}
