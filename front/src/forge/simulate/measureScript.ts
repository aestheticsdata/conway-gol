import { PLAN_LIMITS, SIMULATE_LIMITS } from "@forge/constants";
import { CORE_SOURCE } from "@forge/simulate/coreSource";
import { z } from "zod";

import type { MeasuredPattern } from "@forge/interfaces/forgeTypes";

/** Starts the line the script reports on: whatever the generated code logs itself is not it. */
const REPORT_MARK = "@@forge:";

/** Far more than any plan allows: measuring a flood of cells would only burn the time limit. */
const MAX_MEASURED_CELLS = PLAN_LIMITS.cells.max * 5;
const MAX_COORDINATE = 1000;

/**
 * What runs beside the generated code, in the sandbox: it calls `pattern()`, reads the cells from
 * its answer (rows of `#` and `.`, or [x, y] pairs), and logs them with their measurement. Everything is in one function, so a generated `step` or
 * `measure` never meets the core's.
 */
export const MEASURE_SCRIPT = `
it("draws a pattern", () => {
  if (typeof pattern !== "function") throw new Error("define function pattern()");
  const answer = pattern();
  ${CORE_SOURCE}
  if (!Array.isArray(answer)) throw new Error("pattern() must return a list of rows, or of [x, y] cells");
  const isDrawing = answer.length > 0 && answer.every((row) => typeof row === "string");
  const drawn = isDrawing
    ? answer.flatMap((row, y) => [...row].flatMap((mark, x) => (mark === "#" ? [[x, y]] : [])))
    : answer;
  if (drawn.length > ${MAX_MEASURED_CELLS}) throw new Error("returns " + drawn.length + " cells, far too many");
  const seen = new Set();
  const cells = [];
  for (const cell of drawn) {
    if (!Array.isArray(cell) || cell.length !== 2 || !cell.every(Number.isInteger)) {
      throw new Error("every cell must be [x, y] with whole numbers, got " + JSON.stringify(cell));
    }
    if (cell.some((value) => Math.abs(value) > ${MAX_COORDINATE})) throw new Error("a cell is too far away: " + cell);
    if (!seen.has(cell.join())) cells.push([cell[0], cell[1]]);
    seen.add(cell.join());
  }
  const measurement = measure(cells, { maxGenerations: ${SIMULATE_LIMITS.maxGenerations} });
  const { stableAfter } = measurement;
  let settled;
  if (stableAfter !== null && stableAfter > 0) {
    settled = cells;
    for (let generation = 0; generation < stableAfter; generation++) settled = step(settled);
  }
  console.log("\\n${REPORT_MARK}" + JSON.stringify({ cells, measurement, settled }));
});
`;

const cellsSchema = z.array(z.tuple([z.number(), z.number()]));

const reportSchema = z.object({
  cells: cellsSchema,
  settled: cellsSchema.optional(),
  measurement: z.custom<MeasuredPattern["measurement"]>((value) => typeof value === "object" && value !== null),
});

/** The pattern the script logged, or undefined when it never got that far. */
export function readReport(stdout: string): MeasuredPattern | undefined {
  const line = stdout
    .split("\n")
    .filter((text) => text.startsWith(REPORT_MARK))
    .at(-1);
  return line === undefined ? undefined : reportSchema.parse(JSON.parse(line.slice(REPORT_MARK.length)));
}
