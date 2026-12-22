// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ flatten: z.boolean().optional() });

/** Gathers whatever arrived on its input ports, in port order, into one list. */
export const mergeKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.merge,
  description: "Collects its inputs into one list",
  configSchema,
  defaultPorts: () => ({
    in: [
      { name: "a", schema: {}, required: false },
      { name: "b", schema: {}, required: false },
    ],
    out: [{ name: "list", schema: { type: "array" } }],
  }),
  cacheable: true,
  async execute({ config, inputs }) {
    const values = Object.keys(inputs)
      .sort()
      .map((port) => inputs[port]);
    const list = config.flatten ? values.flat() : values;
    return { outputs: { list: { type: ARTIFACT_TYPE.list, value: list } } };
  },
  summarize: ({ list }) => `${Array.isArray(list) ? list.length : 0} items`,
};
