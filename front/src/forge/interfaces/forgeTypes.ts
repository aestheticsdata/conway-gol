import type { LiveCell, PatternMeasurement } from "@core/interfaces/coreTypes";
import type { PLANNED_KINDS } from "@forge/constants";

export type PlannedKind = (typeof PLANNED_KINDS)[number];

/** What the planner makes of the request: the target the simulation is held to. */
export interface PatternPlan {
  kind: PlannedKind;
  period?: number;
  /** Cells moved per period, for a spaceship. */
  displacement?: LiveCell;
  maxWidth: number;
  maxHeight: number;
  maxCells: number;
  notes: string;
}

/** A pattern as the sandbox measured it. */
export interface MeasuredPattern {
  cells: LiveCell[];
  measurement: PatternMeasurement;
  /** The shape it ends up repeating, when it is not the one drawn. */
  settled?: LiveCell[];
}
