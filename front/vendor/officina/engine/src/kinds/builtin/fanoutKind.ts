// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({
  kind: z.string().min(1),
  config: z.record(z.string(), z.unknown()),
  /** The inner kind's input port each item is given on. */
  itemPort: z.string().min(1),
  /** The inner kind's output port collected for each item. */
  resultPort: z.string().min(1),
});

/** Maps an inner kind over a list, one item at a time (model calls share one GPU queue anyway). */
export const fanoutKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.fanout,
  description: "Runs an inner kind on every item of a list",
  configSchema,
  defaultPorts: () => ({
    in: [{ name: "items", schema: { type: "array" } }],
    out: [{ name: "results", schema: { type: "array" } }],
  }),
  cacheable: true,
  async execute({ config, inputs, invoke }) {
    const items = Array.isArray(inputs.items) ? inputs.items : [];
    const results: unknown[] = [];
    for (const item of items) {
      const outputs = await invoke({ kind: config.kind, config: config.config, inputs: { [config.itemPort]: item } });
      results.push(outputs[config.resultPort]?.value);
    }
    return { outputs: { results: { type: ARTIFACT_TYPE.list, value: results } } };
  },
  summarize: ({ results }) => `${Array.isArray(results) ? results.length : 0} results`,
};
