// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CHAT_EVENT } from "@officina/engine";
import { FROM_WORKER, TO_WORKER } from "@providers/browser/constants";
import { readJsonAnswer } from "@providers/shared/jsonAnswer";

import type { ChatRequest, EmbedRequest } from "@officina/engine";
import type { EngineFactory, FromWorker, MlcEngineLike, ToWorker } from "@providers/browser/interfaces/browserTypes";

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

// Runs inside the inference worker: one WebLLM engine, one generation at a time (the engine's GPU
// queue already serialises calls; the host does not need its own). Kept free of `self` so it is tested
// with a fake engine and a fake post.
export class InferenceHost {
  private readonly factory: EngineFactory;
  private readonly post: (message: FromWorker) => void;
  private readonly now: () => number;
  private engine: MlcEngineLike | undefined;
  private generating: string | undefined;
  private loading: string | undefined;
  private readonly aborted = new Set<string>();

  constructor(
    factory: EngineFactory,
    post: (message: FromWorker) => void,
    now: () => number = () => performance.now(),
  ) {
    this.factory = factory;
    this.post = post;
    this.now = now;
  }

  public async handle(request: ToWorker) {
    try {
      switch (request.type) {
        case TO_WORKER.load:
          await this.engine?.unload();
          this.loading = request.id;
          try {
            this.engine = await this.factory(request.models, (progress) =>
              this.post({ type: FROM_WORKER.progress, id: request.id, progress }),
            );
          } finally {
            this.loading = undefined;
          }
          this.post({ type: FROM_WORKER.result, id: request.id, value: request.models });
          return;
        case TO_WORKER.chat:
          await this.chat(request.id, request.request);
          return;
        case TO_WORKER.embed:
          await this.embed(request.id, request.request);
          return;
        case TO_WORKER.abort:
          this.aborted.add(request.id);
          if (this.generating === request.id) this.engine?.interruptGenerate();
          return;
        case TO_WORKER.unload:
          await this.engine?.unload();
          this.engine = undefined;
          this.post({ type: FROM_WORKER.result, id: request.id, value: null });
          return;
      }
    } catch (error) {
      this.post({
        type: FROM_WORKER.error,
        id: request.id,
        message: message(error),
        aborted: this.aborted.has(request.id),
      });
    }
  }

  /** Weight bytes that streamed in since the last count: they belong to the load in flight. */
  public received(bytes: number) {
    if (this.loading) this.post({ type: FROM_WORKER.bytes, id: this.loading, bytes });
  }

  private loaded() {
    if (!this.engine) throw new Error("no model is loaded: load one first");
    return this.engine;
  }

  private async chat(id: string, request: ChatRequest) {
    const engine = this.loaded();
    const started = this.now();
    let first: number | undefined;
    let text = "";
    let usage = { promptTokens: 0, completionTokens: 0 };
    this.generating = id;
    try {
      const stream = await engine.chat.completions.create({
        model: request.model,
        messages: request.messages,
        temperature: request.temperature,
        seed: request.seed,
        max_tokens: request.maxTokens,
        stream: true,
        stream_options: { include_usage: true },
        ...(request.schema ? { response_format: { type: "json_object", schema: JSON.stringify(request.schema) } } : {}),
      });
      for await (const chunk of stream) {
        const piece = chunk.choices[0]?.delta?.content ?? "";
        if (piece) {
          first ??= this.now();
          text += piece;
          this.post({ type: FROM_WORKER.token, id, text: piece });
        }
        if (chunk.usage) {
          usage = {
            promptTokens: chunk.usage.prompt_tokens ?? 0,
            completionTokens: chunk.usage.completion_tokens ?? 0,
          };
        }
      }
    } finally {
      this.generating = undefined;
    }
    if (this.aborted.delete(id)) throw new Error("aborted");
    const end = this.now();
    this.post({
      type: FROM_WORKER.final,
      id,
      final: {
        type: CHAT_EVENT.final,
        text,
        ...(request.schema ? readJsonAnswer(text) : {}),
        usage,
        timings: { firstTokenMs: (first ?? end) - started, totalMs: end - started },
      },
    });
  }

  private async embed(id: string, request: EmbedRequest) {
    const result = await this.loaded().embeddings.create({ model: request.model, input: request.texts });
    this.post({ type: FROM_WORKER.result, id, value: result.data.map((item) => item.embedding) });
  }
}
