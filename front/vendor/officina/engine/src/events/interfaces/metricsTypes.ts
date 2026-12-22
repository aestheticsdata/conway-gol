// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
export interface GateMetric {
  nodeId: string;
  verdicts: number;
  passes: number;
  passRate: number;
  /** The attempt whose verdict first passed; undefined while none has. */
  attemptsToPass: number | undefined;
  timeMs: number;
}
