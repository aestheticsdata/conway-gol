// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CHAT_EVENT, CHAT_ROLE } from "@engine/gateway/constants";
import { ARTIFACT_TYPE, GATE_KIND, NODE_FLAG } from "@engine/kinds/constants";
import { gatePorts, summarizeVerdict } from "@engine/kinds/gates/verdictPorts";
import { renderTemplate } from "@engine/kinds/template";
import { z } from "zod";

import type { ChatFinal } from "@engine/gateway/interfaces/gatewayTypes";
import type { NodeKind, Verdict } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({
  model: z.string().min(1),
  /** One criterion per line; the judge must cite the line it fails, by number. */
  rubric: z.array(z.string().min(1)).min(1),
  instructions: z.string().optional(),
  temperature: z.number().min(0).max(2),
  seed: z.number().int(),
  maxTokens: z.number().int().positive(),
});

const ANSWER_SCHEMA = {
  type: "object",
  required: ["verdicts"],
  properties: {
    verdicts: {
      type: "array",
      items: {
        type: "object",
        required: ["line", "pass", "reason"],
        properties: { line: { type: "integer" }, pass: { type: "boolean" }, reason: { type: "string" } },
      },
    },
  },
};

interface LineVerdict {
  line: number;
  pass: boolean;
  reason: string;
}

const PROMPT = `Review the work below against each numbered rubric line.
For every line, answer whether the work satisfies it and why, citing the line number.
{{#if instructions}}{{instructions}}
{{/if}}
Rubric:
{{rubric}}

Work:
{{work}}`;

// An LLM judge: a structured verdict per rubric line. Shown as advisory unless a hard gate guards the
// same output (a model grading a model is evidence, not proof). It must cite which line failed; a
// citation of a line that does not exist is itself a failing reason.
export const judgeGateKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: GATE_KIND.judge,
  description: "An LLM judge with a rubric; advisory",
  configSchema,
  defaultPorts: () => gatePorts(),
  cacheable: true,
  async execute({ config, inputs, gateway, emitToken, emitVerdict, flag }) {
    const rubric = config.rubric.map((line, index) => `${index + 1}. ${line}`).join("\n");
    const work = typeof inputs.in === "string" ? inputs.in : JSON.stringify(inputs.in, null, 2);
    let final: ChatFinal | undefined;
    for await (const event of gateway.chat({
      model: config.model,
      messages: [
        { role: CHAT_ROLE.user, content: renderTemplate(PROMPT, { rubric, work, instructions: config.instructions }) },
      ],
      schema: ANSWER_SCHEMA,
      temperature: config.temperature,
      seed: config.seed,
      maxTokens: config.maxTokens,
    })) {
      if (event.type === CHAT_EVENT.token) emitToken(event.text);
      else final = event;
    }
    if (final?.approximate) flag(NODE_FLAG.approximateReplay);
    const verdicts = ((final?.json as { verdicts?: LineVerdict[] } | undefined)?.verdicts ?? []) as LineVerdict[];
    const reasons: string[] = [];
    for (const item of verdicts) {
      const line = config.rubric[item.line - 1];
      if (line === undefined) reasons.push(`the judge cited rubric line ${item.line}, which does not exist`);
      else if (!item.pass) reasons.push(`rubric line ${item.line} (${line}): ${item.reason}`);
    }
    const cited = new Set(verdicts.map((item) => item.line));
    const missing = config.rubric.map((_, index) => index + 1).filter((line) => !cited.has(line));
    if (missing.length > 0) reasons.push(`the judge did not rule on rubric line ${missing.join(", ")}`);
    const passed = verdicts.filter((item) => item.pass && config.rubric[item.line - 1] !== undefined).length;
    const verdict: Verdict = {
      pass: reasons.length === 0,
      score: passed / config.rubric.length,
      reasons,
      evidence: { advisory: true, verdicts },
    };
    emitVerdict(verdict);
    return { outputs: { verdict: { type: ARTIFACT_TYPE.verdict, value: verdict } } };
  },
  summarize: (outputs) => `advisory · ${summarizeVerdict(outputs)}`,
};
