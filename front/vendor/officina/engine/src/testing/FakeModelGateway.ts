// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { canonicalJson } from "@engine/cache/canonical";
import { CHAT_EVENT } from "@engine/gateway/constants";

import type {
  CallOptions,
  ChatEvent,
  ChatRequest,
  ClassifyRequest,
  ClassifyResult,
  EmbedRequest,
  ModelGateway,
} from "@engine/gateway/interfaces/gatewayTypes";
import type { FakeAnswer, FakeGatewayOptions } from "@engine/testing/interfaces/testingTypes";

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * A scripted ModelGateway for tests and the engine's own demos: answers come from `respond`, stream as
 * one token per word, `tokenDelayMs` apart, and every call honours its abort signal. Embeddings and
 * classifications are deterministic functions of the input.
 */
export class FakeModelGateway implements ModelGateway {
  public readonly calls: ChatRequest[] = [];
  private readonly respond: (request: ChatRequest) => FakeAnswer;
  private readonly tokenDelayMs: number;

  constructor(options: FakeGatewayOptions) {
    this.respond = options.respond;
    this.tokenDelayMs = options.tokenDelayMs ?? 0;
  }

  public async *chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent> {
    this.calls.push(request);
    const answer = this.respond(request);
    const text = typeof answer === "string" ? answer : (answer.text ?? canonicalJson(answer.json));
    const words = text.split(/(?<=\s)/);
    for (const word of words) {
      await wait(this.tokenDelayMs, options.signal);
      yield { type: CHAT_EVENT.token, text: word };
    }
    options.signal.throwIfAborted();
    yield {
      type: CHAT_EVENT.final,
      text,
      ...(typeof answer === "string" ? {} : { json: answer.json }),
      usage: {
        promptTokens: request.messages.reduce((sum, m) => sum + m.content.length, 0),
        completionTokens: words.length,
      },
      timings: { firstTokenMs: this.tokenDelayMs, totalMs: this.tokenDelayMs * words.length },
    };
  }

  public async embed(request: EmbedRequest, options: CallOptions) {
    options.signal.throwIfAborted();
    return request.texts.map((text) => [
      text.length,
      [...text].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 997,
    ]);
  }

  public async classify(request: ClassifyRequest, options: CallOptions): Promise<ClassifyResult> {
    options.signal.throwIfAborted();
    const index = request.text.length % request.labels.length;
    const label = request.labels[index] as string;
    return { label, scores: Object.fromEntries(request.labels.map((name) => [name, name === label ? 0.9 : 0.1])) };
  }
}
