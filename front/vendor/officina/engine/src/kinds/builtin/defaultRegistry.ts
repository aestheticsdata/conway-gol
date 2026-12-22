// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { classifyKind } from "@engine/kinds/builtin/classifyKind";
import { embedKind } from "@engine/kinds/builtin/embedKind";
import { fanoutKind } from "@engine/kinds/builtin/fanoutKind";
import { humanKind } from "@engine/kinds/builtin/humanKind";
import { inputKind } from "@engine/kinds/builtin/inputKind";
import { llmKind } from "@engine/kinds/builtin/llmKind";
import { loopKind } from "@engine/kinds/builtin/loopKind";
import { mergeKind } from "@engine/kinds/builtin/mergeKind";
import { outputKind } from "@engine/kinds/builtin/outputKind";
import { routerKind } from "@engine/kinds/builtin/routerKind";
import { toolKind } from "@engine/kinds/builtin/toolKind";
import { consensusGateKind } from "@engine/kinds/gates/consensusGateKind";
import { humanGateKind } from "@engine/kinds/gates/humanGateKind";
import { judgeGateKind } from "@engine/kinds/gates/judgeGateKind";
import { ruleGateKind } from "@engine/kinds/gates/ruleGateKind";
import { schemaGateKind } from "@engine/kinds/gates/schemaGateKind";
import { NodeKindRegistry } from "@engine/kinds/registry";

/**
 * A registry holding every built-in kind and the pure gates; the test gate needs the sandbox and is
 * registered by the app (`createTestGateKind`); domain packs register theirs on top.
 */
export function createDefaultRegistry() {
  return new NodeKindRegistry()
    .register(inputKind)
    .register(llmKind)
    .register(embedKind)
    .register(classifyKind)
    .register(toolKind)
    .register(routerKind)
    .register(loopKind)
    .register(humanKind)
    .register(fanoutKind)
    .register(mergeKind)
    .register(outputKind)
    .register(schemaGateKind)
    .register(ruleGateKind)
    .register(judgeGateKind)
    .register(consensusGateKind)
    .register(humanGateKind);
}
