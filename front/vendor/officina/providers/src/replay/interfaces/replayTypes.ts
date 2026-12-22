// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { Artifact, RunExport } from "@officina/engine";

export interface RecordedToken {
  text: string;
  /** Milliseconds since the previous token (or since the call started, for the first). */
  delayMs: number;
}

/** One chat call inside an execution: its tokens, and its prompt size as recorded (ModelCalled). */
export interface RecordedChat {
  tokens: RecordedToken[];
  promptTokens?: number;
  /** What the call answered for (ModelCalled's `replayKey`), when the step said. */
  replayKey?: string;
}

/** One execution of a node: every chat call it made, in order, and the artifacts it produced. */
export interface RecordedCall {
  runId: string;
  nodeId: string;
  cacheKey: string;
  /** One per model call; a consensus gate makes several. Never empty for a recorded chat. */
  chats: RecordedChat[];
  /** Output artifacts by port (`out` for an llm, `vectors`, `label`…). */
  outputs: Record<string, Artifact>;
}

export interface ReplayOptions {
  recordings: RunExport[];
  speed?: number;
  /** Injected for tests; resolves after `ms`, rejects when the signal aborts. */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
}

/** What Replay serves a call: the recorded execution, and whether it was recorded under another cache key. */
export interface ReplayMatch {
  call: RecordedCall;
  approximate: boolean;
  /** The chats are one item's (`replayKey`): its turns are counted apart from the other items'. */
  item?: string;
}

/** An execution being read from the log: the call so far and the chat in progress. */
export interface OpenCall {
  call: RecordedCall;
  chat: RecordedChat;
  last: number;
}
