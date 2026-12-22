// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { ARTIFACT_TYPE, CHAT_EVENT } from "@officina/engine";
import { REPLAY_MIN_SLEEP_MS, REPLAY_MISS_ERROR, REPLAY_SPEED } from "@providers/replay/constants";
import { itemOf, RecordingIndex } from "@providers/replay/recordingIndex";

import type {
  CallOptions,
  ChatEvent,
  ChatRequest,
  ClassifyRequest,
  ClassifyResult,
  EmbedRequest,
  ModelGateway,
} from "@officina/engine";
import type { ReplayMatch, ReplayOptions } from "@providers/replay/interfaces/replayTypes";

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

function parsed(text: string) {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export class ReplayMissError extends Error {
  public readonly nodeId: string;
  /** The item the call answered for, when nothing was recorded for it. */
  public readonly replayKey: string | undefined;

  constructor(nodeId: string, replayKey?: string) {
    super(
      replayKey === undefined
        ? `no recording for node "${nodeId}": go live to run it`
        : `no recording for "${replayKey}" at node "${nodeId}": go live to run it`,
    );
    this.name = REPLAY_MISS_ERROR;
    this.nodeId = nodeId;
    this.replayKey = replayKey;
  }
}

/**
 * Replays recorded runs as a model provider: the default on first visit, so the whole demo works on any
 * laptop with no download. Exact cache key → the recorded tokens at their recorded pace (× speed), a
 * keyed call getting its own item's chats (an execution recorded before replay keys: the recorded order). A
 * key nobody recorded (an edited prompt, an edited fanout) → for a call that says which item it answers
 * for (`replayKey`), that item's recorded chats, marked approximate, and a miss when it has none (never
 * another item's answer); for any other call, that node's latest recording, marked approximate.
 */
export class ReplayProvider implements ModelGateway {
  private index: RecordingIndex;
  private speed: number;
  private readonly sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  /** Chat calls served so far per execution (run and cache key), and per item when served by item. */
  private readonly turns = new Map<string, number>();

  constructor(options: ReplayOptions) {
    this.index = new RecordingIndex(options.recordings);
    this.speed = options.speed ?? REPLAY_SPEED.real;
    this.sleep = options.sleep ?? wait;
  }

  public get recordedCalls() {
    return this.index.size;
  }

  public setSpeed(speed: number) {
    if (!(speed > 0)) throw new Error("replay speed must be positive");
    this.speed = speed;
  }

  public load(recordings: ReplayOptions["recordings"]) {
    this.index = new RecordingIndex(recordings);
  }

  public async *chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent> {
    const { call, approximate, item } = this.find(options, request.replayKey);
    // The n-th chat of this execution replays the n-th recorded one (a consensus gate samples several);
    // served by item, the n-th chat of that item.
    const execution = `${options.tag?.runId}|${options.tag?.cacheKey}`;
    const turn = item === undefined ? execution : `${execution}|${item}`;
    const index = this.turns.get(turn) ?? 0;
    this.turns.set(turn, index + 1);
    const chat = call.chats[index % Math.max(1, call.chats.length)] ?? { tokens: [] };
    let elapsed = 0;
    // Delays shorter than a frame are owed, and slept together once they add up to one (or at the chat's end).
    let owed = 0;
    for (const token of chat.tokens) {
      owed += token.delayMs / this.speed;
      if (Number.isFinite(owed) && owed >= REPLAY_MIN_SLEEP_MS) {
        await this.sleep(owed, options.signal);
        owed = 0;
      }
      elapsed += token.delayMs;
      options.signal.throwIfAborted();
      yield { type: CHAT_EVENT.token, text: token.text };
    }
    // What is still owed is slept before the answer: the chat keeps its recorded length at this speed.
    if (Number.isFinite(owed) && owed > 0) await this.sleep(owed, options.signal);
    options.signal.throwIfAborted();
    const single = call.chats.length <= 1;
    const out = single ? call.outputs.out : undefined;
    const streamed = chat.tokens.map((token) => token.text).join("");
    const text = streamed || (typeof out?.value === "string" ? out.value : "");
    // A node whose answer is its `out` port gets that value back; any other (a domain kind that turns
    // the answer into ports of its own) gets the streamed JSON parsed again.
    const json =
      out && (out.type === ARTIFACT_TYPE.json || (single && request.schema))
        ? out.value
        : request.schema
          ? parsed(text)
          : undefined;
    yield {
      type: CHAT_EVENT.final,
      text,
      ...(json !== undefined ? { json } : {}),
      ...(approximate ? { approximate } : {}),
      usage: { promptTokens: chat.promptTokens ?? 0, completionTokens: chat.tokens.length },
      timings: { firstTokenMs: chat.tokens[0]?.delayMs ?? 0, totalMs: elapsed },
    };
  }

  public async embed(_request: EmbedRequest, options: CallOptions) {
    const { call } = this.find(options);
    return (call.outputs.vectors?.value ?? []) as number[][];
  }

  public async classify(_request: ClassifyRequest, options: CallOptions): Promise<ClassifyResult> {
    const { call } = this.find(options);
    return call.outputs.label?.value as ClassifyResult;
  }

  private find(options: CallOptions, replayKey?: string): ReplayMatch {
    options.signal.throwIfAborted();
    const tag = options.tag;
    if (!tag) throw new Error("replay needs the engine's call tag (run, node, cache key)");
    const exact = this.index.exact(tag.cacheKey);
    // A keyed call is served by its item even on the exact key, so a fanout that runs in another order never
    // swaps answers; an execution recorded before replay keys existed is served in its recorded order.
    if (exact && replayKey !== undefined && exact.chats.some((chat) => chat.replayKey !== undefined)) {
      const item = itemOf(exact, replayKey);
      if (item) return { call: item, approximate: false, item: replayKey };
      throw new ReplayMissError(tag.nodeId, replayKey);
    }
    if (exact) return { call: exact, approximate: false };
    if (replayKey !== undefined) {
      const recorded = this.index.byItem(tag.nodeId, replayKey);
      if (recorded) return { call: recorded, approximate: true, item: replayKey };
      throw new ReplayMissError(tag.nodeId, replayKey);
    }
    const nearest = this.index.nearest(tag.nodeId);
    if (nearest) return { call: nearest, approximate: true };
    throw new ReplayMissError(tag.nodeId);
  }
}
