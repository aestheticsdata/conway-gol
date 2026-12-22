// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { ChatFinal, ChatRequest, EmbedRequest } from "@officina/engine";
import type { FROM_WORKER, TO_WORKER } from "@providers/browser/constants";
import type { AsyncChannel } from "@providers/shared/AsyncChannel";

export interface LoadProgress {
  /** 0 to 1. */
  fraction: number;
  text: string;
  /** Seconds since this model's load began, as WebLLM reports them (`report.timeElapsed`). */
  elapsedSeconds?: number;
}

export type ToWorker =
  | { type: typeof TO_WORKER.load; id: string; models: string[] }
  | { type: typeof TO_WORKER.chat; id: string; request: ChatRequest }
  | { type: typeof TO_WORKER.embed; id: string; request: EmbedRequest }
  | { type: typeof TO_WORKER.abort; id: string }
  | { type: typeof TO_WORKER.unload; id: string };

export type FromWorker =
  | { type: typeof FROM_WORKER.progress; id: string; progress: LoadProgress }
  | { type: typeof FROM_WORKER.bytes; id: string; bytes: number }
  | { type: typeof FROM_WORKER.token; id: string; text: string }
  | { type: typeof FROM_WORKER.final; id: string; final: ChatFinal }
  | { type: typeof FROM_WORKER.result; id: string; value: unknown }
  | { type: typeof FROM_WORKER.error; id: string; message: string; aborted: boolean };

/** The slice of a Worker the provider uses; tests pass an in-memory pair. */
export interface WorkerPort {
  postMessage(message: ToWorker): void;
  addEventListener(type: "message", listener: (event: MessageEvent<FromWorker>) => void): void;
  terminate(): void;
}

/** The slice of WebLLM's MLCEngine the host drives. */
export interface MlcEngineLike {
  chat: { completions: { create(params: Record<string, unknown>): Promise<AsyncIterable<MlcChunk>> } };
  embeddings: { create(params: Record<string, unknown>): Promise<{ data: { embedding: number[] }[] }> };
  interruptGenerate(): void;
  unload(): Promise<void>;
}

export interface MlcChunk {
  choices: { delta?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
}

export type EngineFactory = (models: string[], onProgress: (progress: LoadProgress) => void) => Promise<MlcEngineLike>;

export interface BrowserProviderOptions {
  worker: WorkerPort;
  isCached?: (modelId: string) => Promise<boolean>;
  now?: () => number;
}

export interface PendingCall {
  channel?: AsyncChannel<FromWorker>;
  resolve?: (value: unknown) => void;
  reject?: (error: unknown) => void;
  onProgress?: (progress: LoadProgress) => void;
  onBytes?: ((bytes: number) => void) | undefined;
}

/** The slice of the Cache API the weight meter stands in front of (`Cache.prototype` in the worker). */
export interface MeteredCache {
  add(request: RequestInfo | URL): Promise<void>;
  put(request: RequestInfo | URL, response: Response): Promise<void>;
}

/** What the weight meter is given: how to fetch, and where each counted chunk goes. */
export interface WeightMeter {
  fetch: (request: RequestInfo | URL) => Promise<Response>;
  /** Bytes of a weight shard's body, as they stream in. */
  onChunk: (bytes: number) => void;
}
