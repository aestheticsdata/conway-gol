import {
  createDefaultRegistry,
  Engine,
  forgeGateway,
  forgePipeline,
  forgeTools,
  MemoryRunStore,
  RUN_STATUS,
} from "@officina/engine";
import { probeGpu } from "@officina/providers";
import { QuickJsRunner } from "@officina/sandbox";
import { describe, expect, it } from "vitest";

// The vendored packages, running from this app: what `pnpm sync:officina` must never break.
describe("the vendored Officina packages", () => {
  it("run a whole pipeline with a retry", async () => {
    const engine = new Engine({
      registry: createDefaultRegistry(),
      gateway: forgeGateway({ fixOnAttempt: 2 }),
      store: new MemoryRunStore(),
      tools: forgeTools,
    });
    const run = engine.startRun({ pipeline: forgePipeline(), inputs: { spec: "a slug function" } });
    const state = await engine.whenFinished(run);
    expect(state.status).toBe(RUN_STATUS.succeeded);
    expect(state.nodes.coder.attempt).toBe(2);
  });

  it("run code in QuickJS", async () => {
    const result = await new QuickJsRunner().run({
      code: "export function two(): number { return 2; }",
      tests: 'it("is two", () => expect(two()).toBe(2));',
    });
    expect(result).toMatchObject({ passed: 1, failed: 0 });
  });

  it("answer without a GPU", async () => {
    expect((await probeGpu(undefined)).verdict).toBe("absent");
  });
});
