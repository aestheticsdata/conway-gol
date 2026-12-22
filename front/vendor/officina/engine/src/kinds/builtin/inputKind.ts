// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ name: z.string().min(1) });

/** Puts one of the run's inputs into the graph (the "Spec" node of Function Forge). */
export const inputKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.input,
  description: "One of the run's inputs",
  configSchema,
  defaultPorts: () => ({ in: [], out: [{ name: "value", schema: {} }] }),
  // Not cached: its output is the run's input, which no cache key covers (and it costs nothing).
  cacheable: false,
  async execute({ config, runInputs }) {
    if (!(config.name in runInputs)) throw new Error(`the run has no input "${config.name}"`);
    const value = runInputs[config.name];
    return { outputs: { value: { type: typeof value === "string" ? ARTIFACT_TYPE.text : ARTIFACT_TYPE.json, value } } };
  },
  summarize: ({ value }) => (typeof value === "string" ? `${value.length} chars` : "json"),
};
