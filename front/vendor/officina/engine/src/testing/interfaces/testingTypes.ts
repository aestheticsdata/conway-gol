// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type {
  ChatRequest,
  ClassifyRequest,
  ClassifyResult,
  EmbedRequest,
} from "@engine/gateway/interfaces/gatewayTypes";
import type { RunStore } from "@engine/store/interfaces/storeTypes";

export type FakeAnswer = string | { text?: string; json?: unknown };

export interface FakeGatewayOptions {
  respond: (request: ChatRequest) => FakeAnswer;
  tokenDelayMs?: number;
}

export interface ForgeScript {
  /** The coder call (1-based) from which the code passes the tests; never when absent. */
  fixOnAttempt?: number;
  tokenDelayMs?: number;
  /** Padding words, to make the coder stream long enough to patch or cancel mid-flight. */
  codeWords?: number;
}

/** A clock the recorder moves by hand, so recordings are reproducible to the millisecond. */
export interface VirtualClock {
  now: number;
}

/** What a scripted model says, and how fast it seems to say it. */
export interface ScriptedGatewayOptions {
  answer: (request: ChatRequest, nodeId: string) => string | Record<string, unknown>;
  classify?: (request: ClassifyRequest) => ClassifyResult;
  /** Vectors for the embedding calls; one zero vector per text when absent. */
  embed?: (request: EmbedRequest) => number[][];
  clock: VirtualClock;
  msPerToken: number;
  firstTokenMs: number;
}

/** How the stamp chain's engine is set up: a node held until `release()`, and the store it keeps runs in. */
export interface StampOptions {
  hold?: string | undefined;
  store?: RunStore | undefined;
}
