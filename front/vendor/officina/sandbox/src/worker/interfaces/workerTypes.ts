// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { SandboxRequest, SandboxResult } from "@sandbox/runner/interfaces/runnerTypes";

export interface SandboxJob {
  request: SandboxRequest;
}

export interface SandboxWorkerLike {
  postMessage(job: SandboxJob): void;
  addEventListener(type: "message", listener: (event: MessageEvent<SandboxResult>) => void): void;
  addEventListener(type: "error", listener: (event: ErrorEvent) => void): void;
  terminate(): void;
}

export type SandboxWorkerFactory = () => SandboxWorkerLike;
