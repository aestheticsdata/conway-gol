// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { canonicalJson } from "@engine/cache/canonical";
import { CHAT_EVENT, CHAT_ROLE } from "@engine/gateway/constants";
import { ARTIFACT_TYPE, COMPARE, GATE_KIND } from "@engine/kinds/constants";
import { summarizeVerdict, VERDICT_SCHEMA } from "@engine/kinds/gates/verdictPorts";
import { renderTemplate } from "@engine/kinds/template";
import { jsonSchemaSchema } from "@engine/spec/schemas";
import { z } from "zod";

import type { ChatFinal } from "@engine/gateway/interfaces/gatewayTypes";
import type { NodeKind, Verdict } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({
  prompt: z.object({ template: z.string(), version: z.number().int().nonnegative() }),
  /** One sample per entry: different seeds, or different models. */
  samples: z.array(z.object({ model: z.string().min(1), seed: z.number().int() })).min(2),
  /** Pass when at least k samples agree. */
  k: z.number().int().min(2),
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().int().positive(),
  schema: jsonSchemaSchema.optional(),
  compare: z.enum([COMPARE.json, COMPARE.text]).optional(),
});

function normalise(final: ChatFinal, compare: string) {
  if (compare === COMPARE.json) return canonicalJson(final.json ?? final.text);
  return final.text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** N samples; the largest group of identical answers wins if it has at least k members. */
export const consensusGateKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: GATE_KIND.consensus,
  description: "Samples N answers and passes when k agree",
  configSchema,
  defaultPorts: () => ({
    in: [{ name: "in", schema: {} }],
    out: [
      { name: "verdict", schema: VERDICT_SCHEMA },
      { name: "answer", schema: {} },
    ],
  }),
  cacheable: true,
  async execute({ config, inputs, gateway, emitVerdict, emitToken }) {
    const compare = config.compare ?? (config.schema ? COMPARE.json : COMPARE.text);
    const content = renderTemplate(config.prompt.template, inputs);
    const answers: ChatFinal[] = [];
    for (const sample of config.samples) {
      for await (const event of gateway.chat({
        model: sample.model,
        messages: [{ role: CHAT_ROLE.user, content }],
        temperature: config.temperature,
        seed: sample.seed,
        maxTokens: config.maxTokens,
        ...(config.schema ? { schema: config.schema } : {}),
      })) {
        // Each sample streams like any answer: the trace shows it, and Replay can play it back.
        if (event.type === CHAT_EVENT.token) emitToken(event.text);
        if (event.type === CHAT_EVENT.final) answers.push(event);
      }
    }
    const groups = new Map<string, ChatFinal[]>();
    for (const answer of answers) {
      const key = normalise(answer, compare);
      groups.set(key, [...(groups.get(key) ?? []), answer]);
    }
    const largest = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    const pass = largest.length >= config.k;
    const verdict: Verdict = {
      pass,
      score: largest.length / config.samples.length,
      reasons: pass ? [] : [`only ${largest.length} of ${config.samples.length} samples agree, ${config.k} needed`],
      evidence: { groups: [...groups.entries()].map(([key, members]) => ({ answer: key, count: members.length })) },
    };
    emitVerdict(verdict);
    const winner = largest[0];
    return {
      outputs: {
        verdict: { type: ARTIFACT_TYPE.verdict, value: verdict },
        ...(pass && winner
          ? {
              answer: {
                type: config.schema ? ARTIFACT_TYPE.json : ARTIFACT_TYPE.text,
                value: winner.json ?? winner.text,
              },
            }
          : {}),
      },
    };
  },
  summarize: summarizeVerdict,
};
