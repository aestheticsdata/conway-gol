import type { SandboxWorkerFactory, SandboxWorkerLike } from "@officina/sandbox";

/**
 * Keeps hold of the sandbox workers in flight. The client ends each of its own after one job; Stop, or
 * leaving the Forge, cannot wait for that.
 */
export function trackWorkers(create: SandboxWorkerFactory) {
  const running = new Set<SandboxWorkerLike>();
  return {
    get count() {
      return running.size;
    },
    create(): SandboxWorkerLike {
      const worker = create();
      const terminate = worker.terminate.bind(worker);
      worker.terminate = () => {
        running.delete(worker);
        terminate();
      };
      running.add(worker);
      return worker;
    },
    stopAll() {
      for (const worker of [...running]) worker.terminate();
    },
  };
}
