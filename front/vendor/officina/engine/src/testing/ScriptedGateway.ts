// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { canonicalJson } from "@engine/cache/canonical";
import { CHAT_EVENT } from "@engine/gateway/constants";

import type {
  CallOptions,
  ChatEvent,
  ChatRequest,
  ClassifyRequest,
  EmbedRequest,
  ModelGateway,
} from "@engine/gateway/interfaces/gatewayTypes";
import type { ScriptedGatewayOptions, VirtualClock } from "@engine/testing/interfaces/testingTypes";

/** Splits an answer into model-sized tokens (about four characters each, words kept whole when short). */
export function toTokens(text: string) {
  return text.match(/\s*\S{1,4}|\s+/g) ?? [];
}

// Plays scripted answers as if a model streamed them, on a virtual clock: a first-token latency, then a
// steady rate. Only the packs' recorders use it, to make their Replay fixtures; the apps never do.
export class ScriptedGateway implements ModelGateway {
  private readonly answer: ScriptedGatewayOptions["answer"];
  private readonly classifier: ScriptedGatewayOptions["classify"];
  private readonly clock: VirtualClock;
  private readonly msPerToken: number;
  private readonly firstTokenMs: number;
  private readonly embedder: ScriptedGatewayOptions["embed"];

  constructor(options: ScriptedGatewayOptions) {
    this.answer = options.answer;
    this.classifier = options.classify;
    this.clock = options.clock;
    this.msPerToken = options.msPerToken;
    this.firstTokenMs = options.firstTokenMs;
    this.embedder = options.embed;
  }

  public async *chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent> {
    const answer = this.answer(request, options.tag?.nodeId ?? "");
    const text = typeof answer === "string" ? answer : canonicalJson(answer);
    const tokens = toTokens(text);
    const started = this.clock.now;
    this.clock.now += this.firstTokenMs;
    for (const token of tokens) {
      this.clock.now += this.msPerToken;
      yield { type: CHAT_EVENT.token, text: token };
    }
    yield {
      type: CHAT_EVENT.final,
      text,
      ...(typeof answer === "string" ? {} : { json: answer }),
      usage: {
        promptTokens: Math.round(request.messages.reduce((sum, m) => sum + m.content.length, 0) / 4),
        completionTokens: tokens.length,
      },
      timings: { firstTokenMs: this.firstTokenMs, totalMs: this.clock.now - started },
    };
  }

  public async embed(request: EmbedRequest) {
    return this.embedder?.(request) ?? request.texts.map(() => [0]);
  }

  public async classify(request: ClassifyRequest) {
    this.clock.now += this.firstTokenMs;
    return this.classifier?.(request) ?? { label: request.labels[0] ?? "", scores: {} };
  }
}
