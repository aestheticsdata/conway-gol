// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, GATE_KIND, RULE_KIND } from "@engine/kinds/constants";
import { gatePorts, summarizeVerdict } from "@engine/kinds/gates/verdictPorts";
import { valueAt } from "@engine/spec/condition";
import { z } from "zod";

import type { NodeKind, Verdict } from "@engine/kinds/interfaces/kindTypes";

const ruleSchema = z.object({
  id: z.string().min(1),
  kind: z.enum([RULE_KIND.regex, RULE_KIND.forbidden, RULE_KIND.range, RULE_KIND.required, RULE_KIND.examples]),
  /** Dotted path into the value; "" is the value itself. */
  path: z.string(),
  pattern: z.string().optional(),
  flags: z.string().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  message: z.string().optional(),
  /** Examples rule: strings the regex must match, and strings it must not. */
  matches: z.array(z.string()).optional(),
  rejects: z.array(z.string()).optional(),
});

const configSchema = z.object({ rules: z.array(ruleSchema).min(1) });

type Rule = z.infer<typeof ruleSchema>;

function asText(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value ?? "");
}

/** The value compiled as a regex, tried on the examples: one reason per example it gets wrong. */
function checkExamples(rule: Rule, source: string) {
  let regex: RegExp;
  try {
    regex = new RegExp(source, rule.flags);
  } catch (error) {
    return [`rule ${rule.id}: /${source}/ is not a valid regex (${(error as Error).message})`];
  }
  return [
    ...(rule.matches ?? [])
      .filter((text) => !regex.test(text))
      .map((text) => `rule ${rule.id}: should match "${text}"`),
    ...(rule.rejects ?? [])
      .filter((text) => regex.test(text))
      .map((text) => `rule ${rule.id}: should reject "${text}"`),
  ];
}

/** One reason per broken rule, or none. Declarative, so a domain pack reuses it with config only. */
function check(rule: Rule, value: unknown): string | string[] | undefined {
  const target = valueAt(value, rule.path);
  const where = rule.path === "" ? "the value" : rule.path;
  const fail = (detail: string) => `rule ${rule.id}: ${rule.message ?? detail}`;
  switch (rule.kind) {
    case RULE_KIND.required:
      return target === undefined || target === null || target === "" ? fail(`${where} is required`) : undefined;
    case RULE_KIND.regex:
      return new RegExp(rule.pattern ?? "", rule.flags).test(asText(target))
        ? undefined
        : fail(`${where} does not match /${rule.pattern}/`);
    case RULE_KIND.forbidden: {
      const match = asText(target).match(new RegExp(rule.pattern ?? "", rule.flags));
      return match ? fail(`${where} contains forbidden "${match[0]}"`) : undefined;
    }
    case RULE_KIND.examples:
      return checkExamples(rule, asText(target).trim());
    case RULE_KIND.range: {
      const number = typeof target === "number" ? target : Number.NaN;
      if (Number.isNaN(number)) return fail(`${where} is not a number`);
      if (rule.min !== undefined && number < rule.min) return fail(`${where} is ${number}, below ${rule.min}`);
      if (rule.max !== undefined && number > rule.max) return fail(`${where} is ${number}, above ${rule.max}`);
      return undefined;
    }
  }
}

export const ruleGateKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: GATE_KIND.rule,
  description: "Checks declarative rules: regex, forbidden patterns, ranges, required fields",
  configSchema,
  defaultPorts: () => gatePorts(),
  cacheable: true,
  async execute({ config, inputs, emitVerdict }) {
    const broken = config.rules.map((rule) => check(rule, inputs.in));
    const reasons = broken.flat().filter((reason): reason is string => reason !== undefined);
    const verdict: Verdict = {
      pass: reasons.length === 0,
      score:
        broken.filter((reason) => reason === undefined || (Array.isArray(reason) && reason.length === 0)).length /
        config.rules.length,
      reasons,
      evidence: { rules: config.rules.length },
    };
    emitVerdict(verdict);
    return { outputs: { verdict: { type: ARTIFACT_TYPE.verdict, value: verdict } } };
  },
  summarize: summarizeVerdict,
};
