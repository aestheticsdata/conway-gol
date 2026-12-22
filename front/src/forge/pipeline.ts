import { FORGE_NODE, FORGE_PIPELINE_ID, GIVE_UP_TOOL, MAX_ATTEMPTS, SIMULATE_GATE_KIND } from "@forge/constants";
import { PLAN_SCHEMA } from "@forge/plan";
import { GENERATOR_SYSTEM, GENERATOR_TEMPLATE, PLANNER_SYSTEM, PLANNER_TEMPLATE } from "@forge/prompts";
import { CODE_RULES } from "@forge/rules";
import { BUILTIN_KIND, EDGE_KIND, GATE_KIND, LLM_EXTRACT, SCHEMA_VERSION, VERDICT_SCHEMA } from "@officina/engine";

import type { PipelineSpec } from "@officina/engine";

const TEXT = { type: "string" };

/**
 * request → planner → generator → rules → simulate → retry (the generator again, with the reasons) →
 * release. When the attempts run out, `giveUp` fails and the run ends failed: an answer that was never
 * right is not handed over as one.
 */
export function patternForgePipeline(model: string): PipelineSpec {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: FORGE_PIPELINE_ID,
    version: 0,
    name: "Pattern Forge",
    inputs: { request: { schema: TEXT } },
    metadata: {},
    nodes: [
      {
        id: FORGE_NODE.request,
        kind: BUILTIN_KIND.input,
        label: "Request",
        config: { name: "request" },
        ports: { in: [], out: [{ name: "value", schema: TEXT }] },
      },
      {
        id: FORGE_NODE.planner,
        kind: BUILTIN_KIND.llm,
        label: "Planner",
        config: {
          model,
          system: PLANNER_SYSTEM,
          prompt: { template: PLANNER_TEMPLATE, version: 1 },
          temperature: 0,
          seed: 1,
          maxTokens: 200,
          schema: PLAN_SCHEMA,
        },
        ports: { in: [{ name: "request", schema: TEXT }], out: [{ name: "out", schema: PLAN_SCHEMA }] },
      },
      {
        id: FORGE_NODE.generator,
        kind: BUILTIN_KIND.llm,
        label: "Generator",
        config: {
          model,
          system: GENERATOR_SYSTEM,
          prompt: { template: GENERATOR_TEMPLATE, version: 1 },
          temperature: 0.7,
          seed: 1,
          maxTokens: 700,
          extract: LLM_EXTRACT.code,
        },
        ports: {
          in: [
            { name: "plan", schema: PLAN_SCHEMA },
            { name: "feedback", schema: {}, required: false },
          ],
          out: [{ name: "out", schema: TEXT }],
        },
      },
      {
        id: FORGE_NODE.rules,
        kind: GATE_KIND.rule,
        label: "Rules",
        config: { rules: CODE_RULES },
        ports: { in: [{ name: "in", schema: TEXT }], out: [{ name: "verdict", schema: VERDICT_SCHEMA }] },
      },
      {
        id: FORGE_NODE.simulate,
        kind: SIMULATE_GATE_KIND,
        label: "Simulation",
        config: {},
        ports: {
          in: [
            { name: "code", schema: TEXT },
            { name: "plan", schema: PLAN_SCHEMA },
            { name: "rules", schema: VERDICT_SCHEMA },
          ],
          out: [
            { name: "verdict", schema: VERDICT_SCHEMA },
            { name: "pattern", schema: {} },
          ],
        },
      },
      {
        id: FORGE_NODE.retry,
        kind: BUILTIN_KIND.loop,
        label: "Retry",
        config: { target: FORGE_NODE.generator, maxAttempts: MAX_ATTEMPTS },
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
        id: FORGE_NODE.release,
        kind: BUILTIN_KIND.output,
        label: "Pattern",
        config: { name: "pattern" },
        ports: {
          in: [
            { name: "pattern", schema: {} },
            { name: "verdict", schema: VERDICT_SCHEMA },
          ],
          out: [{ name: "value", schema: {} }],
        },
      },
      {
        id: FORGE_NODE.giveUp,
        kind: BUILTIN_KIND.tool,
        label: "Give up",
        config: { name: GIVE_UP_TOOL },
        ports: { in: [{ name: "verdict", schema: VERDICT_SCHEMA }], out: [{ name: "out", schema: {} }] },
      },
    ],
    edges: [
      { from: "request.value", to: "planner.request" },
      { from: "planner.out", to: "generator.plan" },
      { from: "generator.out", to: "rules.in" },
      { from: "generator.out", to: "simulate.code" },
      { from: "planner.out", to: "simulate.plan" },
      { from: "rules.verdict", to: "simulate.rules" },
      { from: "simulate.verdict", to: "retry.verdict" },
      { from: "retry.feedback", to: "generator.feedback", kind: EDGE_KIND.feedback },
      { from: "simulate.pattern", to: "release.pattern" },
      { from: "retry.passed", to: "release.verdict" },
      { from: "retry.exhausted", to: "giveUp.verdict" },
    ],
  };
}
