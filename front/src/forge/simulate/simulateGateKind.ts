import { SIMULATE_GATE_KIND, SIMULATE_LIMITS } from "@forge/constants";
import { judgePattern } from "@forge/judge";
import { readPlan } from "@forge/plan";
import { MEASURE_SCRIPT, readReport } from "@forge/simulate/measureScript";
import { ARTIFACT_TYPE, VERDICT_SCHEMA } from "@officina/engine";
import { SOURCE_LANGUAGE, TEST_STATUS } from "@officina/sandbox";
import { z } from "zod";

import type { MeasuredPattern } from "@forge/interfaces/forgeTypes";
import type { NodeKind, Verdict } from "@officina/engine";
import type { SandboxResult, SandboxRunner } from "@officina/sandbox";

const configSchema = z.object({ timeoutMs: z.number().int().positive().optional() });

/** Why the code gave no pattern: it did not run, or what it returned is not one. */
function failureOf(result: SandboxResult) {
  const failed = result.tests.find((test) => test.status !== TEST_STATUS.passed);
  return result.error ?? failed?.message ?? "gave no pattern";
}

function verdictOf(plan: unknown, result: SandboxResult): Verdict {
  const pattern: MeasuredPattern | undefined = readReport(result.stdout);
  if (!pattern) return { pass: false, reasons: [failureOf(result)] };
  const reasons = judgePattern(readPlan(plan), pattern);
  return { pass: reasons.length === 0, reasons, evidence: pattern };
}

/**
 * Runs the generated code in QuickJS, plays what it drew, and holds it to the plan. Code the rules gate
 * refused is never run: its reasons pass through, so one verdict reaches the retry either way.
 */
export function createSimulateGateKind(runner: SandboxRunner): NodeKind<z.infer<typeof configSchema>> {
  return {
    kind: SIMULATE_GATE_KIND,
    description: "Plays the pattern in the sandbox and compares it with the plan",
    configSchema,
    defaultPorts: () => ({
      in: [
        { name: "code", schema: { type: "string" } },
        { name: "plan", schema: {} },
        { name: "rules", schema: VERDICT_SCHEMA },
      ],
      out: [
        { name: "verdict", schema: VERDICT_SCHEMA },
        { name: "pattern", schema: {} },
      ],
    }),
    cacheable: true,
    async execute({ config, inputs, emitVerdict }) {
      const rules = inputs.rules as Verdict;
      const verdict = rules.pass
        ? verdictOf(
            inputs.plan,
            await runner.run({
              code: String(inputs.code ?? ""),
              tests: MEASURE_SCRIPT,
              language: SOURCE_LANGUAGE.ts,
              limits: { timeoutMs: config.timeoutMs ?? SIMULATE_LIMITS.timeoutMs },
            }),
          )
        : { pass: false, reasons: rules.reasons };
      emitVerdict(verdict);
      return {
        outputs: {
          verdict: { type: ARTIFACT_TYPE.verdict, value: verdict },
          ...(verdict.pass ? { pattern: { type: ARTIFACT_TYPE.json, value: verdict.evidence } } : {}),
        },
      };
    },
    summarize: ({ verdict }) => ((verdict as Verdict | undefined)?.pass ? "as planned" : "not as planned"),
  };
}
