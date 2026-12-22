import { createSandboxWorker } from "@officina/sandbox/sandbox-worker";

import type { ForgeRuntimeOptions } from "@forge/runtime/ForgeRuntime";
import type { WorkerPort } from "@officina/providers";

/** The two real workers. The inference one brings WebLLM, so even its loader is fetched on Go live only. */
export function createForgeWorkers(): Pick<ForgeRuntimeOptions, "createSandboxWorker" | "createInferenceWorker"> {
  return {
    createSandboxWorker,
    async createInferenceWorker() {
      const { createInferenceWorker } = await import("@officina/providers/inference-worker");
      return createInferenceWorker() as unknown as WorkerPort;
    },
  };
}
