// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, GATE_KIND } from "@officina/engine";
import { SOURCE_LANGUAGE, TEST_STATUS } from "@sandbox/runner/constants";
import { z } from "zod";

import type { NodeKind, Verdict } from "@officina/engine";
import type { SandboxRunner } from "@sandbox/runner/interfaces/runnerTypes";

const configSchema = z.object({
  language: z.enum([SOURCE_LANGUAGE.ts, SOURCE_LANGUAGE.js]).optional(),
  timeoutMs: z.number().int().positive().optional(),
  memoryMB: z.number().int().positive().optional(),
});

/** Runs a test artifact against a code artifact in the sandbox; the verdict lists every failing test. */
export function createTestGateKind(runner: SandboxRunner): NodeKind<z.infer<typeof configSchema>> {
  return {
    kind: GATE_KIND.test,
    description: "Runs the tests against the code in the sandbox",
    configSchema,
    defaultPorts: () => ({
      in: [
        { name: "code", schema: { type: "string" } },
        { name: "tests", schema: { type: "string" } },
      ],
      out: [{ name: "verdict", schema: { type: "object", required: ["pass", "reasons"] } }],
    }),
    cacheable: true,
    async execute({ config, inputs, emitVerdict }) {
      const result = await runner.run({
        code: String(inputs.code ?? ""),
        tests: String(inputs.tests ?? ""),
        language: config.language ?? SOURCE_LANGUAGE.ts,
        limits: {
          ...(config.timeoutMs ? { timeoutMs: config.timeoutMs } : {}),
          ...(config.memoryMB ? { memoryBytes: config.memoryMB * 1024 * 1024 } : {}),
        },
      });
      const total = result.passed + result.failed;
      const reasons = result.error
        ? [result.error]
        : result.tests
            .filter((test) => test.status !== TEST_STATUS.passed)
            .map((test) => `${test.name}: ${test.message}`);
      const verdict: Verdict = {
        pass: !result.error && result.failed === 0 && result.passed > 0,
        score: total === 0 ? 0 : result.passed / total,
        reasons,
        evidence: result,
      };
      emitVerdict(verdict);
      return { outputs: { verdict: { type: ARTIFACT_TYPE.verdict, value: verdict } } };
    },
    summarize: ({ verdict }) => {
      const evidence = (verdict as { evidence?: { passed: number; failed: number } } | undefined)?.evidence;
      return evidence ? `${evidence.passed}/${evidence.passed + evidence.failed} pass` : "—";
    },
  };
}
