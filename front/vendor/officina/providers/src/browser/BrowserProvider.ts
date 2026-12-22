// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CHAT_EVENT } from "@officina/engine";
import { FROM_WORKER, TO_WORKER } from "@providers/browser/constants";
import { AsyncChannel } from "@providers/shared/AsyncChannel";
import { classifyByEmbedding } from "@providers/shared/similarity";

import type {
  CallOptions,
  ChatEvent,
  ChatRequest,
  ClassifyRequest,
  ClassifyResult,
  EmbedRequest,
  ModelGateway,
} from "@officina/engine";
import type {
  BrowserProviderOptions,
  FromWorker,
  LoadProgress,
  PendingCall,
  ToWorker,
  WorkerPort,
} from "@providers/browser/interfaces/browserTypes";

function abortError() {
  return new DOMException("aborted", "AbortError");
}

// The in-browser provider, on the main thread: it owns no GPU state itself, it talks to the inference
// worker. Every call gets an id; the worker's messages are routed back to the call by that id.
export class BrowserProvider implements ModelGateway {
  private readonly worker: WorkerPort;
  private readonly isCachedCheck: (modelId: string) => Promise<boolean>;
  private readonly pending = new Map<string, PendingCall>();
  private sequence = 0;
  private loadedModels: string[] = [];

  constructor(options: BrowserProviderOptions) {
    this.worker = options.worker;
    this.isCachedCheck = options.isCached ?? (async () => false);
    this.worker.addEventListener("message", (event) => this.receive(event.data));
  }

  public get models() {
    return [...this.loadedModels];
  }

  public isCached(modelId: string) {
    return this.isCachedCheck(modelId);
  }

  /**
   * Downloads (or reads from the browser cache) and compiles the models; reports progress, and the weight
   * bytes as they stream in when the caller asks for them.
   */
  public async load(models: string[], onProgress: (progress: LoadProgress) => void, onBytes?: (bytes: number) => void) {
    await this.request({ type: TO_WORKER.load, id: this.nextId(), models }, { onProgress, onBytes });
    this.loadedModels = [...models];
  }

  public async unload() {
    await this.request({ type: TO_WORKER.unload, id: this.nextId() }, {});
    this.loadedModels = [];
  }

  public terminate() {
    this.worker.terminate();
    for (const call of this.pending.values()) {
      call.reject?.(new Error("the inference worker was stopped"));
      call.channel?.fail(new Error("the inference worker was stopped"));
    }
    this.pending.clear();
  }

  public async *chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent> {
    options.signal.throwIfAborted();
    const id = this.nextId();
    const channel = new AsyncChannel<FromWorker>();
    this.pending.set(id, { channel });
    const onAbort = () => this.worker.postMessage({ type: TO_WORKER.abort, id });
    options.signal.addEventListener("abort", onAbort, { once: true });
    this.worker.postMessage({ type: TO_WORKER.chat, id, request });
    try {
      for await (const message of channel) {
        if (message.type === FROM_WORKER.token) yield { type: CHAT_EVENT.token, text: message.text };
        else if (message.type === FROM_WORKER.final) yield message.final;
      }
    } catch (error) {
      if (options.signal.aborted) throw abortError();
      throw error;
    } finally {
      options.signal.removeEventListener("abort", onAbort);
      this.pending.delete(id);
    }
  }

  public async embed(request: EmbedRequest, options: CallOptions) {
    options.signal.throwIfAborted();
    return (await this.request({ type: TO_WORKER.embed, id: this.nextId(), request }, {})) as number[][];
  }

  /** Zero-shot by embedding similarity, with an embedding model from WebLLM's own list. */
  public async classify(request: ClassifyRequest, options: CallOptions): Promise<ClassifyResult> {
    const vectors = await this.embed({ model: request.model, texts: [request.text, ...request.labels] }, options);
    return classifyByEmbedding(vectors, request.labels);
  }

  private nextId() {
    this.sequence += 1;
    return `call-${this.sequence}`;
  }

  private request(message: ToWorker, call: PendingCall) {
    return new Promise<unknown>((resolve, reject) => {
      this.pending.set(message.id, { ...call, resolve, reject });
      this.worker.postMessage(message);
    });
  }

  private receive(message: FromWorker) {
    const call = this.pending.get(message.id);
    if (!call) return;
    if (call.channel) {
      if (message.type === FROM_WORKER.error) call.channel.fail(new Error(message.message));
      else {
        call.channel.push(message);
        if (message.type === FROM_WORKER.final) call.channel.end();
      }
      return;
    }
    if (message.type === FROM_WORKER.progress) call.onProgress?.(message.progress);
    else if (message.type === FROM_WORKER.bytes) call.onBytes?.(message.bytes);
    else if (message.type === FROM_WORKER.error) {
      this.pending.delete(message.id);
      call.reject?.(message.aborted ? abortError() : new Error(message.message));
    } else if (message.type === FROM_WORKER.result) {
      this.pending.delete(message.id);
      call.resolve?.(message.value);
    }
  }
}
