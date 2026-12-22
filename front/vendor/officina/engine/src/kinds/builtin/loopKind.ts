// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind, Verdict } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({
  /** The node to send back to on a fail (the Coder). */
  target: z.string().min(1),
  /** Total attempts the target gets, the first one included. */
  maxAttempts: z.number().int().min(1),
});

// Retry-with-feedback, bounded. Reads a gate's verdict: a pass goes on through `passed`; a fail with
// attempts left asks the engine to rerun the target with the verdict's reasons on its `feedback`
// port; a fail with none left goes out through `exhausted` (a human gate, in Function Forge).
export const loopKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.loop,
  description: "Retries its target with the gate's reasons as feedback, a bounded number of times",
  configSchema,
  defaultPorts: () => ({
    in: [{ name: "verdict", schema: { type: "object", required: ["pass", "reasons"] } }],
    out: [
      { name: "passed", schema: {} },
      { name: "exhausted", schema: {} },
      { name: "feedback", schema: {} },
    ],
  }),
  cacheable: false,
  async execute({ config, inputs, iteration }) {
    const verdict = inputs.verdict as Verdict;
    if (verdict.pass) return { outputs: { passed: { type: ARTIFACT_TYPE.verdict, value: verdict } } };
    if (iteration + 1 < config.maxAttempts) {
      return { retry: { feedback: { type: ARTIFACT_TYPE.feedback, value: { attempt: iteration + 1, ...verdict } } } };
    }
    return { outputs: { exhausted: { type: ARTIFACT_TYPE.verdict, value: verdict } } };
  },
  summarize: (outputs) => ("passed" in outputs ? "passed" : "exhausted"),
};
