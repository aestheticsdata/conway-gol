// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ name: z.string().min(1) });

/** The end of a pipeline: what it releases (Function Forge's "Patch": the function and its tests). */
export const outputKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.output,
  description: "A pipeline result",
  configSchema,
  defaultPorts: () => ({ in: [{ name: "in", schema: {} }], out: [{ name: "value", schema: {} }] }),
  cacheable: true,
  async execute({ inputs }) {
    const value = Object.keys(inputs).length === 1 ? Object.values(inputs)[0] : inputs;
    return { outputs: { value: { type: typeof value === "string" ? ARTIFACT_TYPE.text : ARTIFACT_TYPE.json, value } } };
  },
  summarize: ({ value }) => (typeof value === "string" ? `${value.length} chars` : "released"),
};
