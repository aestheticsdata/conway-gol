// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// @officina/providers — every model call in Opifex goes through one of these, behind the engine's
// ModelGateway. The inference worker is a separate entry: `@officina/providers/inference-worker`.

export { BrowserProvider } from "@providers/browser/BrowserProvider";
export { FROM_WORKER, TO_WORKER } from "@providers/browser/constants";
export { InferenceHost } from "@providers/browser/InferenceHost";
export { buildCatalog, generalSibling, MAX_DOWNLOAD_GB, parameterBillions } from "@providers/catalog/catalog";
export { CATALOG_TIER } from "@providers/catalog/constants";
export { GPU_VERDICT } from "@providers/gpu/constants";
export { probeGpu } from "@providers/gpu/probe";
export { DEFAULT_LOCAL_SERVERS, LOCAL_FLAVOR } from "@providers/local/constants";
export { LocalServerProvider } from "@providers/local/LocalServerProvider";
export { REPLAY_MISS_ERROR, REPLAY_SPEED } from "@providers/replay/constants";
export { ReplayMissError, ReplayProvider } from "@providers/replay/ReplayProvider";
export { RecordingIndex } from "@providers/replay/recordingIndex";
export { PROVIDER } from "@providers/router/constants";
export { ProviderRouter } from "@providers/router/ProviderRouter";
export { classifyByEmbedding, cosine } from "@providers/shared/similarity";
export { ProviderStatusStore } from "@providers/status/ProviderStatusStore";

export type * from "@providers/browser/interfaces/browserTypes";
export type * from "@providers/catalog/interfaces/catalogTypes";
export type * from "@providers/gpu/interfaces/gpuTypes";
export type * from "@providers/local/interfaces/localTypes";
export type * from "@providers/replay/interfaces/replayTypes";
export type * from "@providers/router/interfaces/routerTypes";
export type * from "@providers/status/interfaces/statusTypes";
