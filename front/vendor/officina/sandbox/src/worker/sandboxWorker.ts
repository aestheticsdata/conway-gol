// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/// <reference lib="webworker" />
import { QuickJsRunner } from "@sandbox/runner/QuickJsRunner";

import type { SandboxJob } from "@sandbox/worker/interfaces/workerTypes";

// One execution per worker: the client creates it, posts one job, reads one result, terminates it.
const runner = new QuickJsRunner();
self.addEventListener("message", async (event: MessageEvent<SandboxJob>) => {
  self.postMessage(await runner.run(event.data.request));
});
