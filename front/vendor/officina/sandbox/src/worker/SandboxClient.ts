// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { DEFAULT_LIMITS } from "@sandbox/runner/constants";
import { KILL_MARGIN_MS } from "@sandbox/worker/constants";

import type { SandboxRequest, SandboxResult, SandboxRunner } from "@sandbox/runner/interfaces/runnerTypes";
import type { SandboxWorkerFactory } from "@sandbox/worker/interfaces/workerTypes";

// One worker per execution (brief): a run cannot leak state into the next, and if QuickJS's own
// deadline ever fails to fire, terminating the worker at the wall-clock limit still stops it.
export class SandboxClient implements SandboxRunner {
  private readonly create: SandboxWorkerFactory;

  constructor(create: SandboxWorkerFactory) {
    this.create = create;
  }

  public run(request: SandboxRequest) {
    const timeoutMs = request.limits?.timeoutMs ?? DEFAULT_LIMITS.timeoutMs;
    const worker = this.create();
    return new Promise<SandboxResult>((resolve) => {
      const started = Date.now();
      const finish = (result: SandboxResult) => {
        clearTimeout(timer);
        worker.terminate();
        resolve(result);
      };
      const killed = (reason: string): SandboxResult => ({
        passed: 0,
        failed: 0,
        tests: [],
        stdout: "",
        error: reason,
        durationMs: Date.now() - started,
      });
      const timer = setTimeout(
        () => finish(killed(`killed after ${timeoutMs + KILL_MARGIN_MS} ms`)),
        timeoutMs + KILL_MARGIN_MS,
      );
      worker.addEventListener("message", (event) => finish(event.data));
      worker.addEventListener("error", (event) => finish(killed(`the sandbox worker crashed: ${event.message}`)));
      worker.postMessage({ request });
    });
  }
}
