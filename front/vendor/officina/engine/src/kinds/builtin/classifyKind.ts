// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({
  model: z.string().min(1),
  labels: z.array(z.string().min(1)).min(2),
  priority: z.number().int().optional(),
});

/** Zero-shot classification (the Router Showcase sorts specs by difficulty with it). */
export const classifyKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.classify,
  description: "Zero-shot classification of a text into one of the configured labels",
  configSchema,
  defaultPorts: () => ({
    in: [{ name: "text", schema: { type: "string" } }],
    out: [{ name: "label", schema: { type: "object", required: ["label", "scores"] } }],
  }),
  cacheable: true,
  async execute({ config, inputs, gateway }) {
    const result = await gateway.classify({
      model: config.model,
      text: String(inputs.text ?? ""),
      labels: config.labels,
    });
    return { outputs: { label: { type: ARTIFACT_TYPE.label, value: result } } };
  },
  summarize: ({ label }) => String((label as { label?: string } | undefined)?.label ?? "—"),
};
