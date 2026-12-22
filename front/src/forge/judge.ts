import { boundsOf, fromCells } from "@core/cells";
import { PATTERN_KIND } from "@core/constants";

import type { MeasuredPattern, PatternPlan } from "@forge/interfaces/forgeTypes";

const KIND_NAME = {
  [PATTERN_KIND.stillLife]: "a still life",
  [PATTERN_KIND.oscillator]: "an oscillator",
  [PATTERN_KIND.spaceship]: "a spaceship",
  [PATTERN_KIND.dies]: "a pattern that dies",
  [PATTERN_KIND.chaotic]: "never repeats",
} as const;

/** A direction does not matter, nor which way the pattern was drawn: a glider going up is a glider. */
function distance(displacement: readonly number[]) {
  return displacement
    .map(Math.abs)
    .sort((a, b) => a - b)
    .join(",");
}

/** The shape the pattern ends up as, drawn, when that shape would do: the next attempt can start from it. */
function settledDrawing(plan: PatternPlan, { measurement, settled = [] }: MeasuredPattern) {
  const { width, height } = boundsOf(settled);
  const fits = width <= plan.maxWidth && height <= plan.maxHeight && settled.length <= plan.maxCells;
  const isWanted = measurement.kind === plan.kind && (plan.period ?? measurement.period) === measurement.period;
  if (settled.length === 0 || !fits || !isWanted) return "";
  const rows = fromCells(settled).map((row) => row.map((cell) => (cell ? "#" : ".")).join(""));
  return `. Draw that shape:\n${rows.join("\n")}`;
}

function behaviourReason(plan: PatternPlan, pattern: MeasuredPattern) {
  const { measurement } = pattern;
  const { kind, period, stableAfter, displacement } = measurement;
  const wanted = plan.period === undefined ? KIND_NAME[plan.kind] : `period ${plan.period}`;
  if (kind === PATTERN_KIND.dies && plan.kind !== PATTERN_KIND.dies) return `dies at generation ${stableAfter}`;
  if (kind === PATTERN_KIND.chaotic) return `never repeats, wanted ${wanted}`;
  if (plan.kind === PATTERN_KIND.dies) {
    return kind === PATTERN_KIND.dies ? undefined : `is ${KIND_NAME[kind]}, wanted ${wanted}`;
  }
  if (stableAfter !== null && stableAfter > 0) {
    return `changes shape for ${stableAfter} generation${stableAfter === 1 ? "" : "s"}, then is ${KIND_NAME[kind]}${settledDrawing(plan, pattern)}`;
  }
  if (plan.period !== undefined && period !== plan.period) return `period ${period}, wanted ${plan.period}`;
  if (kind !== plan.kind) return `is ${KIND_NAME[kind]}, wanted ${wanted}`;
  if (plan.displacement && distance(displacement) !== distance(plan.displacement)) {
    return `moves ${displacement.join(",")}, wanted ${plan.displacement.join(",")}`;
  }
  return undefined;
}

/**
 * Holds a measured pattern to its plan: one short reason per thing wrong, none when it is what was
 * asked. The reasons are what the generator reads before its next attempt.
 */
export function judgePattern(plan: PatternPlan, pattern: MeasuredPattern) {
  const { population, boundingBox } = pattern.measurement;
  if (population === 0) return ["has no cells"];
  const { width, height } = boundingBox;
  const { maxWidth, maxHeight, maxCells } = plan;
  return [
    behaviourReason(plan, pattern),
    width > maxWidth || height > maxHeight ? `${width}×${height}, max ${maxWidth}×${maxHeight}` : undefined,
    population > maxCells ? `${population} cells, max ${maxCells}` : undefined,
  ].filter((reason): reason is string => reason !== undefined);
}
