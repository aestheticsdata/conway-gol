// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { CHAT_EVENT, CHAT_ROLE } from "@engine/gateway/constants";
import type { JsonSchema } from "@engine/spec/interfaces/specTypes";

export type ChatRole = (typeof CHAT_ROLE)[keyof typeof CHAT_ROLE];

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  /** Constrain the answer to JSON valid against this schema (structured output). */
  schema?: JsonSchema;
  temperature: number;
  seed: number;
  maxTokens: number;
  /**
   * What the call answers for, for Replay (a fanout item's id): Replay serves the answer recorded for the
   * same node and key when the cache key misses. Providers that run a model ignore it.
   */
  replayKey?: string;
}

export interface ChatUsage {
  promptTokens: number;
  completionTokens: number;
}

export interface ChatTimings {
  firstTokenMs: number;
  totalMs: number;
}

export interface ChatToken {
  type: typeof CHAT_EVENT.token;
  text: string;
}

export interface ChatFinal {
  type: typeof CHAT_EVENT.final;
  text: string;
  json?: unknown;
  /**
   * The answer was asked as JSON and was not complete JSON (cut at the token limit, or unreadable):
   * `json` then holds the part that was complete, or nothing.
   */
  incomplete?: boolean;
  /** A replay that had no exact recording and served the nearest one. */
  approximate?: boolean;
  /** Which provider answered; the router stamps it. */
  provider?: string;
  /** The model that answered, when it is not the one asked for (the router substituted it). */
  model?: string;
  usage: ChatUsage;
  timings: ChatTimings;
}

export type ChatEvent = ChatToken | ChatFinal;

export interface EmbedRequest {
  model: string;
  texts: string[];
}

export interface ClassifyRequest {
  model: string;
  text: string;
  labels: string[];
}

export interface ClassifyResult {
  label: string;
  scores: Record<string, number>;
}

/** Who is calling: lets Replay find the recording made under the same cache key. */
export interface CallTag {
  runId: string;
  nodeId: string;
  cacheKey: string;
}

export interface CallOptions {
  signal: AbortSignal;
  /** Higher runs first on the single GPU queue. */
  priority: number;
  tag?: CallTag;
}

/** Every model call in the system goes through this one interface (brief: provider-agnostic). */
export interface ModelGateway {
  chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent>;
  embed(request: EmbedRequest, options: CallOptions): Promise<number[][]>;
  classify(request: ClassifyRequest, options: CallOptions): Promise<ClassifyResult>;
}

/** The gateway a node sees: its abort signal and priority are already bound. */
export interface BoundGateway {
  chat(request: ChatRequest): AsyncIterable<ChatEvent>;
  embed(request: EmbedRequest): Promise<number[][]>;
  classify(request: ClassifyRequest): Promise<ClassifyResult>;
}
