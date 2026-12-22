// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { BUILTIN_KIND } from "@engine/kinds/constants";
import { EDGE_KIND, SCHEMA_VERSION } from "@engine/spec/schemas";
import { FakeModelGateway } from "@engine/testing/FakeModelGateway";

import type { ToolRequest, Verdict } from "@engine/kinds/interfaces/kindTypes";
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";
import type { ForgeScript } from "@engine/testing/interfaces/testingTypes";

const VERDICT_SCHEMA = { type: "object", required: ["pass", "reasons"] };
const PLAN_SCHEMA = { type: "object", required: ["steps"] };

export const FORGE_MODEL = { planner: "fake-planner", coder: "fake-coder" } as const;

export const CODER_TEMPLATE =
  "Implement:\n{{plan}}\n{{#if feedback}}Previous attempt failed:\n{{feedback.reasons}}{{/if}}";

/**
 * A miniature Function Forge, the shape of the real demo pipeline: spec → planner → coder → tests →
 * loop (retry the coder with the failures, at most 3 attempts) → release, or a person when the loop is
 * exhausted. The "tests" are a tool, until the sandbox's test gate exists (P3).
 */
export function forgePipeline(): PipelineSpec {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "mini-forge",
    version: 0,
    name: "Mini Function Forge",
    inputs: { spec: { schema: { type: "string" } } },
    metadata: {},
    nodes: [
      {
        id: "spec",
        kind: BUILTIN_KIND.input,
        label: "Spec",
        config: { name: "spec" },
        ports: { in: [], out: [{ name: "value", schema: { type: "string" } }] },
      },
      {
        id: "planner",
        kind: BUILTIN_KIND.llm,
        label: "Planner",
        config: {
          model: FORGE_MODEL.planner,
          prompt: { template: "Plan: {{spec}}", version: 1 },
          temperature: 0,
          seed: 42,
          maxTokens: 256,
          schema: PLAN_SCHEMA,
        },
        ports: { in: [{ name: "spec", schema: { type: "string" } }], out: [{ name: "out", schema: PLAN_SCHEMA }] },
      },
      {
        id: "coder",
        kind: BUILTIN_KIND.llm,
        label: "Coder",
        config: {
          model: FORGE_MODEL.coder,
          prompt: { template: CODER_TEMPLATE, version: 3 },
          temperature: 0.2,
          seed: 42,
          maxTokens: 1024,
        },
        ports: {
          in: [
            { name: "plan", schema: PLAN_SCHEMA },
            { name: "feedback", schema: {}, required: false },
          ],
          out: [{ name: "out", schema: { type: "string" } }],
        },
      },
      {
        id: "tests",
        kind: BUILTIN_KIND.tool,
        label: "Tests",
        config: { name: "runTests" },
        ports: { in: [{ name: "code", schema: { type: "string" } }], out: [{ name: "out", schema: VERDICT_SCHEMA }] },
      },
      {
        id: "retry",
        kind: BUILTIN_KIND.loop,
        label: "Retry",
        config: { target: "coder", maxAttempts: 3 },
        ports: {
          in: [{ name: "verdict", schema: VERDICT_SCHEMA }],
          out: [
            { name: "passed", schema: VERDICT_SCHEMA },
            { name: "exhausted", schema: VERDICT_SCHEMA },
            { name: "feedback", schema: {} },
          ],
        },
      },
      {
        id: "release",
        kind: BUILTIN_KIND.tool,
        label: "Release",
        config: { name: "release" },
        ports: {
          in: [
            { name: "code", schema: { type: "string" } },
            { name: "verdict", schema: VERDICT_SCHEMA },
          ],
          out: [{ name: "out", schema: {} }],
        },
      },
      {
        id: "human",
        kind: BUILTIN_KIND.human,
        label: "Human",
        config: { title: "Tests still fail after 3 attempts" },
        ports: {
          in: [{ name: "in", schema: {} }],
          out: [
            { name: "approved", schema: {} },
            { name: "rejected", schema: {} },
          ],
        },
      },
    ],
    edges: [
      { from: "spec.value", to: "planner.spec" },
      { from: "planner.out", to: "coder.plan" },
      { from: "coder.out", to: "tests.code" },
      { from: "tests.out", to: "retry.verdict" },
      { from: "retry.feedback", to: "coder.feedback", kind: EDGE_KIND.feedback },
      { from: "retry.passed", to: "release.verdict" },
      { from: "coder.out", to: "release.code" },
      { from: "retry.exhausted", to: "human.in" },
    ],
  };
}

/** Code that passes the fake tests contains "fixed"; `fixOnAttempt` says when the coder gets there. */
export function forgeGateway(script: ForgeScript) {
  let coderCalls = 0;
  return new FakeModelGateway({
    tokenDelayMs: script.tokenDelayMs ?? 0,
    respond: (request) => {
      if (request.model === FORGE_MODEL.planner) return { json: { steps: ["normalise", "slug"] } };
      coderCalls += 1;
      const fixed = script.fixOnAttempt !== undefined && coderCalls >= script.fixOnAttempt;
      const words = script.codeWords ?? 3;
      return `export function slugify() { return ${fixed ? "fixed" : "buggy"} ${"word ".repeat(words)}}`;
    },
  });
}

export const forgeTools = {
  runTests: ({ inputs }: ToolRequest): Verdict => {
    const pass = String(inputs.code).includes("fixed");
    return { pass, reasons: pass ? [] : ["handles German sharp s: expected strasse, received stra-e"] };
  },
  release: ({ inputs }: ToolRequest) => ({ released: String(inputs.code).length }),
};
