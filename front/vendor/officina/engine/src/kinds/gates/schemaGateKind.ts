// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, GATE_KIND } from "@engine/kinds/constants";
import { gatePorts, summarizeVerdict } from "@engine/kinds/gates/verdictPorts";
import { jsonSchemaSchema } from "@engine/spec/schemas";
import { validateJson } from "@engine/spec/validateJson";
import { z } from "zod";

import type { NodeKind, Verdict } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ schema: jsonSchemaSchema });

/** Validates a JSON value (a plan, an extraction) against a JSON Schema; every violation is a reason. */
export const schemaGateKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: GATE_KIND.schema,
  description: "Validates JSON against a JSON Schema",
  configSchema,
  defaultPorts: () => gatePorts(),
  cacheable: true,
  async execute({ config, inputs, emitVerdict }) {
    const problems = validateJson(inputs.in, config.schema);
    const verdict: Verdict = { pass: problems.length === 0, reasons: problems, evidence: { value: inputs.in } };
    emitVerdict(verdict);
    return { outputs: { verdict: { type: ARTIFACT_TYPE.verdict, value: verdict } } };
  },
  summarize: summarizeVerdict,
};
