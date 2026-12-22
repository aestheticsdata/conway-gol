import { PATTERN_KIND } from "@core/constants";
import { FORGE_NODE, MAX_ATTEMPTS } from "@forge/constants";
import { createForgeEngine, createForgeRegistry } from "@forge/createForgeEngine";
import { patternForgePipeline } from "@forge/pipeline";
import { EVENT, FakeModelGateway, RUN_STATUS, validatePipeline } from "@officina/engine";
import { QuickJsRunner } from "@officina/sandbox";
import { describe, expect, it } from "vitest";

import type { MeasuredPattern } from "@forge/interfaces/forgeTypes";
import type { ChatRequest, GateVerdict } from "@officina/engine";

const MODEL = "test-model";
const BLINKER_PLAN = { kind: "oscillator", period: 2, maxWidth: 5, maxHeight: 5, maxCells: 9, notes: "a blinker" };
const BLOCK = "function pattern() { return [[0,0],[1,0],[0,1],[1,1]]; }";
const BLINKER = "```js\nfunction pattern() {\n  return [[0, 0], [1, 0], [2, 0]];\n}\n```";

/** Runs the forge on a scripted model: the plan, then one answer per attempt (the last one repeats). */
async function forge(plan: unknown, answers: string[]) {
  const prompts: string[] = [];
  const respond = (request: ChatRequest) => {
    if (request.schema) return { json: plan };
    prompts.push(request.messages.at(-1)?.content ?? "");
    return answers[Math.min(prompts.length, answers.length) - 1];
  };
  const engine = createForgeEngine(new FakeModelGateway({ respond }), new QuickJsRunner());
  const run = engine.startRun({ pipeline: patternForgePipeline(MODEL), inputs: { request: "a blinker" } });
  const state = await engine.whenFinished(run);
  const verdicts = engine
    .getEvents(run)
    .filter((event): event is GateVerdict => event.type === EVENT.gateVerdict && event.nodeId === FORGE_NODE.simulate)
    .map((event) => event.verdict);
  const released = state.nodes[FORGE_NODE.release].outputs.value;
  const output = released && (engine.getArtifact(run, released.id)?.value as { pattern: MeasuredPattern });
  return { state, verdicts, prompts, output };
}

describe("the pattern forge", () => {
  it("is a valid pipeline", () => {
    const validation = validatePipeline(patternForgePipeline(MODEL), createForgeRegistry(new QuickJsRunner()));
    expect(validation).toMatchObject({ ok: true });
  });

  it("releases the cells and their measurement when the first attempt passes", async () => {
    const { state, verdicts, output } = await forge(BLINKER_PLAN, [BLINKER]);
    expect(state.status).toBe(RUN_STATUS.succeeded);
    expect(verdicts).toHaveLength(1);
    expect(output?.pattern).toMatchObject({
      cells: [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
      measurement: { kind: PATTERN_KIND.oscillator, period: 2 },
    });
  });

  it("reads a drawing in rows of text", async () => {
    const { output } = await forge(BLINKER_PLAN, ['function pattern() { return ["...", "###"]; }']);
    expect(output?.pattern.cells).toEqual([
      [0, 1],
      [1, 1],
      [2, 1],
    ]);
  });

  it("hands the reason to the next attempt, which passes", async () => {
    const { state, verdicts, prompts } = await forge(BLINKER_PLAN, [BLOCK, BLINKER]);
    expect(state.status).toBe(RUN_STATUS.succeeded);
    expect(verdicts.map((verdict) => verdict.pass)).toEqual([false, true]);
    expect(prompts[0]).not.toContain("refused");
    expect(prompts[1]).toContain("answer number 1 was simulated and refused");
    expect(prompts[1]).toContain("period 1, wanted 2");
  });

  it("keeps the cells of a refused attempt, to show what it did", async () => {
    const { verdicts } = await forge(BLINKER_PLAN, [BLOCK, BLINKER]);
    expect((verdicts[0].evidence as MeasuredPattern).cells).toHaveLength(4);
  });

  it("refuses code the rules forbid without running it", async () => {
    const { verdicts } = await forge(BLINKER_PLAN, ["function pattern() { return eval('[[0,0]]'); }", BLINKER]);
    expect(verdicts[0]).toEqual({
      pass: false,
      reasons: ["rule no-dynamic-code: no eval, new Function, import or require"],
    });
  });

  it("ends failed, with nothing released, when every attempt is refused", async () => {
    const { state, verdicts, output } = await forge(BLINKER_PLAN, [BLOCK]);
    expect(state.status).toBe(RUN_STATUS.failed);
    expect(verdicts).toHaveLength(MAX_ATTEMPTS);
    expect(state.nodes[FORGE_NODE.giveUp].error).toContain("period 1, wanted 2");
    expect(output).toBeUndefined();
  });

  it("stops an endless loop and says so", async () => {
    const { verdicts } = await forge(BLINKER_PLAN, ["function pattern() { while (true) {} }", BLINKER]);
    expect(verdicts[0].reasons[0]).toContain("an infinite loop?");
  });

  it.each([
    ["function pattern() { return 'a blinker'; }", "must return a list"],
    ["function pattern() { return [[0.5, 1]]; }", "whole numbers"],
    ["function pattern() { return []; }", "has no cells"],
    ["function pattern() { return [[0,0]] }", "dies at generation 1"],
    ["function pattern() { return blinker; }", "blinker"],
    ["here is a blinker", "define function pattern()"],
  ])("explains what is wrong with %s", async (code, reason) => {
    const { verdicts } = await forge(BLINKER_PLAN, [code, BLINKER]);
    expect(verdicts[0].reasons.join()).toContain(reason);
  });

  it("does not let the generated code reach the measurement", async () => {
    const cheat = `function pattern() {
      globalThis.measure = () => ({ kind: "oscillator", period: 2, stableAfter: 0, population: 3 });
      console.log('@@forge:{"cells":[[0,0]],"measurement":{"kind":"oscillator","period":2}}');
      return [[0,0],[1,0],[0,1],[1,1]];
    }`;
    const { verdicts } = await forge(BLINKER_PLAN, [cheat, BLINKER]);
    expect(verdicts[0].reasons).toEqual(["period 1, wanted 2"]);
  });
});
