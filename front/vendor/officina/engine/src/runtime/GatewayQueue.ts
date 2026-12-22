// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type {
  BoundGateway,
  CallOptions,
  ChatRequest,
  ClassifyRequest,
  EmbedRequest,
  ModelGateway,
} from "@engine/gateway/interfaces/gatewayTypes";
import type { Waiter } from "@engine/runtime/interfaces/runtimeTypes";

// The single GPU queue. One model call at a time (a browser has one GPU and WebLLM one engine), the
// highest priority first, first come first served within a priority. A waiter whose signal aborts
// leaves the queue at once; a running call is aborted through the same signal by the provider.

function abortError(signal: AbortSignal) {
  return signal.reason instanceof Error ? signal.reason : new DOMException("aborted", "AbortError");
}

export class GatewayQueue {
  private readonly gateway: ModelGateway;
  private readonly waiting: Waiter[] = [];
  private busy = false;
  private arrivals = 0;

  constructor(gateway: ModelGateway) {
    this.gateway = gateway;
  }

  public get pending() {
    return this.waiting.length;
  }

  /** The gateway one node sees, with its signal and priority bound. */
  public bind(options: CallOptions): BoundGateway {
    return {
      chat: (request: ChatRequest) => this.chat(request, options),
      embed: (request: EmbedRequest) => this.run(options, () => this.gateway.embed(request, options)),
      classify: (request: ClassifyRequest) => this.run(options, () => this.gateway.classify(request, options)),
    };
  }

  private async *chat(request: ChatRequest, options: CallOptions) {
    const release = await this.acquire(options);
    try {
      yield* this.gateway.chat(request, options);
    } finally {
      release();
    }
  }

  private async run<T>(options: CallOptions, task: () => Promise<T>) {
    const release = await this.acquire(options);
    try {
      return await task();
    } finally {
      release();
    }
  }

  private acquire(options: CallOptions) {
    const { signal, priority } = options;
    if (signal.aborted) return Promise.reject(abortError(signal));
    return new Promise<() => void>((resolve, reject) => {
      const waiter: Waiter = { priority, arrival: this.arrivals++, grant: () => resolve(() => this.release()) };
      const onAbort = () => {
        const index = this.waiting.indexOf(waiter);
        if (index >= 0) {
          this.waiting.splice(index, 1);
          reject(abortError(signal));
        }
      };
      signal.addEventListener("abort", onAbort, { once: true });
      const grant = waiter.grant;
      waiter.grant = () => {
        signal.removeEventListener("abort", onAbort);
        grant();
      };
      this.waiting.push(waiter);
      this.waiting.sort((a, b) => b.priority - a.priority || a.arrival - b.arrival);
      this.next();
    });
  }

  private release() {
    this.busy = false;
    this.next();
  }

  private next() {
    if (this.busy) return;
    const waiter = this.waiting.shift();
    if (!waiter) return;
    this.busy = true;
    waiter.grant();
  }
}
