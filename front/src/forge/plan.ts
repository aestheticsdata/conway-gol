import { PATTERN_KIND } from "@core/constants";
import { PLAN_LIMITS, PLANNED_KINDS } from "@forge/constants";
import { z } from "zod";

import type { PatternPlan } from "@forge/interfaces/forgeTypes";

const integer = { type: "integer" };

/** The planner's answer, constrained: a small model cannot answer anything but a plan. */
export const PLAN_SCHEMA = {
  type: "object",
  properties: {
    kind: { type: "string", enum: [...PLANNED_KINDS] },
    period: integer,
    displacement: { type: "array", items: integer, minItems: 2, maxItems: 2 },
    maxWidth: integer,
    maxHeight: integer,
    maxCells: integer,
    notes: { type: "string" },
  },
  required: ["kind", "maxWidth", "maxHeight", "maxCells", "notes"],
};

type Range = { min: number; max: number };

function clamp(value: number, { min, max }: Range) {
  return Math.min(max, Math.max(min, value));
}

function limit(range: Range & { fallback: number }) {
  return z
    .number()
    .int()
    .catch(range.fallback)
    .transform((value) => clamp(value, range));
}

const planSchema = z.object({
  kind: z.enum(PLANNED_KINDS),
  period: z.number().int().optional().catch(undefined),
  displacement: z.tuple([z.number().int(), z.number().int()]).optional().catch(undefined),
  maxWidth: limit(PLAN_LIMITS.side),
  maxHeight: limit(PLAN_LIMITS.side),
  maxCells: limit(PLAN_LIMITS.cells),
  notes: z.string().catch(""),
});

const REPEATS: ReadonlySet<string> = new Set([PATTERN_KIND.oscillator, PATTERN_KIND.spaceship]);

/**
 * The plan as the gate reads it. A model fills in fields that mean nothing for its kind (a still life
 * with a period of 0) and sizes no pattern fits in: the first are dropped, the second brought in range.
 */
export function readPlan(answer: unknown): PatternPlan {
  const { period, displacement, ...plan } = planSchema.parse(answer);
  const moves = plan.kind === PATTERN_KIND.spaceship && displacement?.some((step) => step !== 0);
  const repeats = REPEATS.has(plan.kind) && period !== undefined && period > 1;
  return {
    ...plan,
    ...(repeats ? { period: clamp(period, PLAN_LIMITS.period) } : {}),
    ...(moves && displacement ? { displacement } : {}),
  };
}
