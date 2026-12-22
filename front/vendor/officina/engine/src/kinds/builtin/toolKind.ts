// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ name: z.string().min(1), args: z.record(z.string(), z.unknown()).optional() });

/** A deterministic function registered with the engine by name (domain packs bring their own). */
export const toolKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.tool,
  description: "A registered deterministic tool",
  configSchema,
  defaultPorts: () => ({ in: [{ name: "in", schema: {} }], out: [{ name: "out", schema: {} }] }),
  cacheable: true,
  async execute({ config, inputs, tool }) {
    const value = await tool(config.name)({ inputs, args: config.args ?? {} });
    return { outputs: { out: { type: ARTIFACT_TYPE.json, value } } };
  },
  summarize: () => "tool output",
};
