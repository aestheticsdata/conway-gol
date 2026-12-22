import { PATTERN_KIND } from "@core/constants";

/** The steps of the pipeline, in order. */
export const FORGE_NODE = {
  request: "request",
  planner: "planner",
  generator: "generator",
  rules: "rules",
  simulate: "simulate",
  retry: "retry",
  release: "release",
  giveUp: "giveUp",
} as const;

export const FORGE_PIPELINE_ID = "pattern-forge";
export const SIMULATE_GATE_KIND = "patternGate";
export const GIVE_UP_TOOL = "giveUp";

/** The first attempt included. */
export const MAX_ATTEMPTS = 5;

/** What a plan may ask for: a chaotic pattern is what a failed one looks like, never a wish. */
export const PLANNED_KINDS = [
  PATTERN_KIND.stillLife,
  PATTERN_KIND.oscillator,
  PATTERN_KIND.spaceship,
  PATTERN_KIND.dies,
] as const;

export const PLAN_LIMITS = {
  side: { min: 2, max: 40, fallback: 12 },
  cells: { min: 3, max: 200, fallback: 40 },
  period: { min: 1, max: 60 },
} as const;

/** The longest program the rules gate lets through. */
export const MAX_CODE_LENGTH = 2000;

export const SIMULATE_LIMITS = {
  timeoutMs: 2000,
  maxGenerations: 256,
} as const;
