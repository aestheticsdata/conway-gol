import { RECORDINGS } from "@forge/recordings";
import { ForgeRuntime } from "@forge/runtime/ForgeRuntime";
import { trackWorkers } from "@forge/runtime/sandboxWorkers";
import { describe, expect, it, vi } from "vitest";

import type { WorkerPort } from "@officina/providers";
import type { SandboxWorkerLike } from "@officina/sandbox";

function silentWorker() {
  return { postMessage: vi.fn(), addEventListener: vi.fn(), terminate: vi.fn(), onmessage: null, onerror: null };
}

function runtimeWith(inference = silentWorker()) {
  /** What ends each sandbox worker made, before the tracker wraps it. */
  const sandboxes: ReturnType<typeof vi.fn>[] = [];
  const runtime = new ForgeRuntime({
    recordings: RECORDINGS,
    createSandboxWorker: () => {
      const worker = silentWorker();
      sandboxes.push(worker.terminate);
      return worker as unknown as SandboxWorkerLike;
    },
    createInferenceWorker: async () => inference as unknown as WorkerPort,
  });
  return { runtime, sandboxes, inference };
}

describe("the workers of the Forge", () => {
  it("forgets a worker that ended, and ends the others at once", () => {
    const made = [silentWorker(), silentWorker()];
    const ends = made.map((worker) => worker.terminate);
    const workers = trackWorkers(() => made.shift() as unknown as SandboxWorkerLike);
    workers.create().terminate();
    workers.create();
    expect(workers.count).toBe(1);
    workers.stopAll();
    expect(workers.count).toBe(0);
    for (const end of ends) expect(end).toHaveBeenCalledTimes(1);
  });

  it("ends the sandbox in flight on Stop, and reports nothing more", async () => {
    const { runtime, sandboxes } = runtimeWith();
    const onProgress = vi.fn();
    runtime.start("a still life", onProgress);
    await vi.waitFor(() => expect(sandboxes).toHaveLength(1), { timeout: 10_000 });
    const heard = onProgress.mock.calls.length;
    runtime.stop();
    expect(sandboxes[0]).toHaveBeenCalled();
    expect(onProgress).toHaveBeenCalledTimes(heard);
  }, 15_000);

  it("ends the inference worker when the screen is left while a model loads", async () => {
    const { runtime, inference } = runtimeWith();
    const loading = runtime.goLive({ id: "model", name: "Model", sizeGB: 1 }, () => {});
    await vi.waitFor(() => expect(inference.postMessage).toHaveBeenCalled());
    runtime.dispose();
    await expect(loading).rejects.toThrow();
    expect(inference.terminate).toHaveBeenCalled();
    expect(runtime.isLive).toBe(false);
  });
});
