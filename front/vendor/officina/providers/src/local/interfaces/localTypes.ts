// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { LOCAL_FLAVOR } from "@providers/local/constants";

export type LocalFlavor = (typeof LOCAL_FLAVOR)[keyof typeof LOCAL_FLAVOR];

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface LocalServer {
  flavor: LocalFlavor;
  baseUrl: string;
}

export interface LocalServerOptions extends LocalServer {
  fetch?: FetchLike;
  /**
   * The hosts it may talk to; `LOCAL_HOSTS` when absent (the browser never sets it). Only a headless
   * caller widens it, with a fixed list of its own (the CLI: the docker bridge gateway).
   */
  allowedHosts?: ReadonlySet<string>;
  /**
   * Ollama's context window for each chat (`num_ctx`); the server's default when absent (the browser
   * never sets it). The CLI sets it so a long diff is read whole and the KV cache stays bounded.
   */
  contextTokens?: number;
}

export interface DetectOptions {
  servers?: readonly LocalServer[];
  fetch?: FetchLike;
  timeoutMs?: number;
  /** The page's origin, quoted in the "how to allow this page" hint. */
  origin?: string;
}

export interface LocalDetection {
  found: (LocalServer & { models: string[] })[];
  /** Empty when something was found; otherwise what to do about it. */
  hint: string;
}
