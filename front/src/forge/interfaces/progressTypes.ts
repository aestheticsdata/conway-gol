import type { FORGE_NODE, FORGE_OUTCOME, STEP_STATUS } from "@forge/constants";
import type { MeasuredPattern, PatternPlan } from "@forge/interfaces/forgeTypes";

export type StepStatus = (typeof STEP_STATUS)[keyof typeof STEP_STATUS];
export type ForgeOutcome = (typeof FORGE_OUTCOME)[keyof typeof FORGE_OUTCOME];

/** The steps the panel shows; the others (the loop, the release) are plumbing. */
export type ForgeStep =
  | typeof FORGE_NODE.planner
  | typeof FORGE_NODE.generator
  | typeof FORGE_NODE.rules
  | typeof FORGE_NODE.simulate;

export interface ForgeAttempt {
  number: number;
  /** The code as it streams in. */
  code: string;
  /** Undefined until the simulation, or the rules before it, have spoken. */
  passed?: boolean;
  reasons: string[];
  /** Kept for a refused attempt too, as long as it drew something. */
  pattern?: MeasuredPattern;
}

/** A run as the panel shows it, rebuilt from the engine's events alone. */
export interface ForgeProgress {
  outcome: ForgeOutcome;
  steps: Record<ForgeStep, StepStatus>;
  plan?: PatternPlan;
  attempts: ForgeAttempt[];
  /** Why the run broke, when it did. */
  error?: string;
}
