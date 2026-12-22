// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, BUILTIN_KIND, HUMAN_DECISION } from "@engine/kinds/constants";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ title: z.string().min(1), instructions: z.string().optional() });

// Holds its branch until a person answers. Approve passes the input on, edit-and-approve passes the
// edited value, reject goes out through `rejected` with the note. Never cached: a person's answer is
// not a function of the inputs.
export const humanKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.human,
  description: "Waits for a person to approve, edit or reject",
  configSchema,
  defaultPorts: () => ({
    in: [{ name: "in", schema: {} }],
    out: [
      { name: "approved", schema: {} },
      { name: "rejected", schema: {} },
    ],
  }),
  cacheable: false,
  async execute({ config, inputs, requestHuman }) {
    const resolution = await requestHuman({ title: config.title, instructions: config.instructions, inputs });
    if (resolution.decision === HUMAN_DECISION.reject) {
      return { outputs: { rejected: { type: ARTIFACT_TYPE.json, value: { note: resolution.note ?? "", inputs } } } };
    }
    const value = resolution.decision === HUMAN_DECISION.edit ? resolution.value : inputs.in;
    return { outputs: { approved: { type: ARTIFACT_TYPE.json, value } } };
  },
  summarize: (outputs) => ("approved" in outputs ? "approved" : "rejected"),
};
