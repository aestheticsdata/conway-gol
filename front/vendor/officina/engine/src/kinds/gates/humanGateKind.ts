// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, GATE_KIND, HUMAN_DECISION } from "@engine/kinds/constants";
import { VERDICT_SCHEMA } from "@engine/kinds/gates/verdictPorts";
import { z } from "zod";

import type { NodeKind, Verdict } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({ title: z.string().min(1), instructions: z.string().optional() });

// The human gate: pauses its branch with a review payload (the work and, when wired, the evidence that
// sent it here), resumes on approve / edit-and-approve / reject. Its verdict records who decided what;
// `approved` carries the (possibly edited) work on, `rejected` carries the note back.
export const humanGateKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: GATE_KIND.human,
  description: "A person approves, edits and approves, or rejects",
  configSchema,
  defaultPorts: () => ({
    in: [
      { name: "in", schema: {} },
      { name: "evidence", schema: {}, required: false },
    ],
    out: [
      { name: "verdict", schema: VERDICT_SCHEMA },
      { name: "approved", schema: {} },
      { name: "rejected", schema: {} },
    ],
  }),
  cacheable: false,
  async execute({ config, inputs, requestHuman, emitVerdict }) {
    const resolution = await requestHuman({
      title: config.title,
      instructions: config.instructions,
      work: inputs.in,
      evidence: inputs.evidence,
    });
    const rejected = resolution.decision === HUMAN_DECISION.reject;
    const verdict: Verdict = {
      pass: !rejected,
      reasons: rejected ? [resolution.note ?? "rejected"] : [],
      evidence: { decision: resolution.decision, edited: resolution.decision === HUMAN_DECISION.edit },
    };
    emitVerdict(verdict);
    const value = resolution.decision === HUMAN_DECISION.edit ? resolution.value : inputs.in;
    return {
      outputs: {
        verdict: { type: ARTIFACT_TYPE.verdict, value: verdict },
        ...(rejected
          ? { rejected: { type: ARTIFACT_TYPE.json, value: { note: resolution.note ?? "" } } }
          : { approved: { type: typeof value === "string" ? ARTIFACT_TYPE.text : ARTIFACT_TYPE.json, value } }),
      },
    };
  },
  summarize: (outputs) => ("approved" in outputs ? "approved" : "rejected"),
};
