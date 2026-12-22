import { GIVE_UP_TOOL } from "@forge/constants";
import { createSimulateGateKind } from "@forge/simulate/simulateGateKind";
import { createDefaultRegistry, Engine, MemoryRunStore } from "@officina/engine";

import type { ModelGateway, ToolRequest, Verdict } from "@officina/engine";
import type { SandboxRunner } from "@officina/sandbox";

/** The registry's own kinds, and the gate that plays patterns. */
export function createForgeRegistry(runner: SandboxRunner) {
  const registry = createDefaultRegistry();
  registry.register(createSimulateGateKind(runner));
  return registry;
}

/** Ends the run as failed: the loop alone would leave it green with nothing released. */
function giveUp({ inputs }: ToolRequest) {
  const { reasons } = inputs.verdict as Verdict;
  throw new Error(`no attempt passed: ${reasons.join("; ")}`);
}

export function createForgeEngine(gateway: ModelGateway, runner: SandboxRunner) {
  return new Engine({
    registry: createForgeRegistry(runner),
    gateway,
    store: new MemoryRunStore(),
    tools: { [GIVE_UP_TOOL]: giveUp },
  });
}
