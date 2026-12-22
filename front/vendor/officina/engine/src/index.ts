// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// @officina/engine — the event-sourced pipeline runtime. See ARCHITECTURE.md.

export { canonicalJson, hashOf, sha256, shortHash } from "@engine/cache/canonical";
export { compareFields, holds, quoteOf } from "@engine/consensus/fields";
export { TOUR_ANCHOR, TOUR_OVER, TOUR_PLACE } from "@engine/domain/constants";
export { registerDomainPack, validateDomainPack } from "@engine/domain/domainPack";
export { withModels } from "@engine/domain/models";
export { EVENT, NODE_STATUS, RUN_STATUS } from "@engine/events/constants";
export { gateMetrics } from "@engine/events/gateMetrics";
export { isFinished, reduce, replayLog } from "@engine/events/reduce";
export { CHAT_EVENT, CHAT_ROLE } from "@engine/gateway/constants";
export { createDefaultRegistry } from "@engine/kinds/builtin/defaultRegistry";
export {
  ARTIFACT_TYPE,
  BUILTIN_KIND,
  COMPARE,
  GATE_KIND,
  HUMAN_DECISION,
  LLM_EXTRACT,
  NODE_FLAG,
  RULE_KIND,
} from "@engine/kinds/constants";
export { VERDICT_SCHEMA } from "@engine/kinds/gates/verdictPorts";
export { NodeKindRegistry } from "@engine/kinds/registry";
export { renderTemplate, templateVariables } from "@engine/kinds/template";
export { applyOps, diffPipelines, staleNodes, touchedNodes } from "@engine/patch/applyOps";
export { checkPatch } from "@engine/patch/checkPatch";
export { PATCH_OP, PATCH_POLICY } from "@engine/patch/constants";
export { invertOps } from "@engine/patch/invertOps";
export { Engine, RUN_EXPORT_FORMAT } from "@engine/runtime/Engine";
export { GatewayQueue } from "@engine/runtime/GatewayQueue";
export { conditionHolds, valueAt } from "@engine/spec/condition";
export { downstreamOf, nodesBetween, parsePortRef, topologicalOrder, upstreamOf } from "@engine/spec/graph";
export { isPortCompatible } from "@engine/spec/portCompat";
export { EDGE_KIND, pipelineSchema, SCHEMA_VERSION } from "@engine/spec/schemas";
export { validatePipeline } from "@engine/spec/validate";
export { validateJson } from "@engine/spec/validateJson";
export { IndexedDbRunStore } from "@engine/store/IndexedDbRunStore";
export { MemoryRunStore } from "@engine/store/MemoryRunStore";
export { FakeModelGateway } from "@engine/testing/FakeModelGateway";
export { CODER_TEMPLATE, FORGE_MODEL, forgeGateway, forgePipeline, forgeTools } from "@engine/testing/forge";
export { ScriptedGateway, toTokens } from "@engine/testing/ScriptedGateway";
export { STAMP_KIND, STAMP_NODE, STAMP_VERSION, stampEngine, stampPipeline } from "@engine/testing/stampChain";
export { findQuote } from "@engine/text/anchor";

export type * from "@engine/consensus/interfaces/consensusTypes";
export type * from "@engine/domain/interfaces/domainTypes";
export type * from "@engine/events/interfaces/eventTypes";
export type * from "@engine/events/interfaces/metricsTypes";
export type * from "@engine/gateway/interfaces/gatewayTypes";
export type * from "@engine/kinds/interfaces/kindTypes";
export type * from "@engine/patch/interfaces/patchTypes";
export type * from "@engine/runtime/interfaces/runtimeTypes";
export type * from "@engine/spec/interfaces/specTypes";
export type * from "@engine/store/interfaces/storeTypes";
export type * from "@engine/testing/interfaces/testingTypes";
export type * from "@engine/text/interfaces/anchorTypes";
