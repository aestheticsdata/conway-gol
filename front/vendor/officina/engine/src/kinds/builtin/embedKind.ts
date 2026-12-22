// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ model: z.string().min(1), priority: z.number().int().optional() });

export const embedKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.embed,
  description: "Embeddings for a text or a list of texts",
  configSchema,
  defaultPorts: () => ({
    in: [{ name: "texts", schema: { anyOf: [{ type: "string" }, { type: "array", items: { type: "string" } }] } }],
    out: [{ name: "vectors", schema: { type: "array" } }],
  }),
  cacheable: true,
  async execute({ config, inputs, gateway }) {
    const texts = Array.isArray(inputs.texts) ? inputs.texts.map(String) : [String(inputs.texts ?? "")];
    const vectors = await gateway.embed({ model: config.model, texts });
    return { outputs: { vectors: { type: ARTIFACT_TYPE.vectors, value: vectors } } };
  },
  summarize: ({ vectors }) => `${Array.isArray(vectors) ? vectors.length : 0} vectors`,
};
