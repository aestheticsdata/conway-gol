// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { hashOf } from "@engine/cache/canonical";
import { EVENT, NODE_STATUS, RUN_STATUS } from "@engine/events/constants";
import { isFinished, reduce } from "@engine/events/reduce";
import { CHAT_EVENT } from "@engine/gateway/constants";
import { ARTIFACT_TYPE, NODE_FLAG } from "@engine/kinds/constants";
import { diffPipelines } from "@engine/patch/applyOps";
import { checkPatch } from "@engine/patch/checkPatch";
import { PATCH_POLICY } from "@engine/patch/constants";
import { makeArtifact, refOf } from "@engine/runtime/artifacts";
import { JSON_REASK, PROGRESS_THROTTLE_MS, READINESS } from "@engine/runtime/constants";
import { readiness } from "@engine/runtime/readiness";
import { nodesBetween, topologicalOrder } from "@engine/spec/graph";

import type {
  Artifact,
  ArtifactRef,
  EventDraft,
  NodeRunState,
  RunEvent,
  RunState,
} from "@engine/events/interfaces/eventTypes";
import type { BoundGateway, ChatFinal, ChatRequest } from "@engine/gateway/interfaces/gatewayTypes";
import type {
  ArtifactDraft,
  ExecutionContext,
  HumanResolution,
  InvokeRequest,
  NodeKind,
  NodeProgress,
  Verdict,
} from "@engine/kinds/interfaces/kindTypes";
import type { Patch } from "@engine/patch/interfaces/patchTypes";
import type {
  ArtifactSite,
  CacheLookup,
  ContextRequest,
  ExecutionOutcome,
  HumanWaiter,
  MeteredCall,
  PatchResult,
  ProgressGate,
  RunDependencies,
  RunListener,
  RunUpdate,
} from "@engine/runtime/interfaces/runtimeTypes";
import type { NodeSpec, PipelineSpec } from "@engine/spec/interfaces/specTypes";

const RUNNABLE = new Set<string>([NODE_STATUS.queued, NODE_STATUS.stale]);

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function abortReason() {
  return new DOMException("aborted", "AbortError");
}

// One run: its log, its state (always `reduce` of the log), and the scheduler that turns ready nodes
// into executions. Every change goes through `append`, so what the UI sees, what the store keeps and
// what a replay rebuilds are the same thing.
export class RunController {
  public readonly runId: string;
  private readonly deps: RunDependencies;
  private readonly events: RunEvent[] = [];
  private readonly listeners = new Set<RunListener>();
  private readonly running = new Map<string, AbortController>();
  private readonly launching = new Set<string>();
  private readonly executions = new Set<Promise<void>>();
  private readonly progressGates = new Map<string, ProgressGate>();
  private readonly humanWaiters = new Map<string, HumanWaiter>();
  private readonly artifacts = new Map<string, Artifact>();
  private current: RunState | undefined;
  private writes: Promise<void> = Promise.resolve();
  private scheduled = false;
  private cancelling = false;
  private storeError: unknown;

  constructor(runId: string, deps: RunDependencies) {
    this.runId = runId;
    this.deps = deps;
  }

  public get state() {
    if (!this.current) throw new Error(`run ${this.runId} has no events yet`);
    return this.current;
  }

  public get log(): readonly RunEvent[] {
    return this.events;
  }

  public get pipeline(): PipelineSpec {
    const pipeline = this.state.versions[this.state.currentVersion];
    if (!pipeline) throw new Error(`run ${this.runId} lost pipeline version ${this.state.currentVersion}`);
    return pipeline;
  }

  public subscribe(listener: RunListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Waits until the store has every event appended so far; rethrows a write that failed. */
  public async flush() {
    await this.writes;
    if (this.storeError) throw this.storeError;
  }

  public append(draft: EventDraft) {
    const event = { ...draft, runId: this.runId, seq: this.events.length, at: this.deps.clock.now() } as RunEvent;
    this.record(event);
    return event;
  }

  /** Takes over an event from another run's log (a fork's prefix), keeping its time. */
  public adopt(event: RunEvent) {
    this.record({ ...event, runId: this.runId, seq: this.events.length });
  }

  public remember(artifact: Artifact) {
    this.artifacts.set(artifact.id, artifact);
  }

  public artifact(id: string) {
    return this.artifacts.get(id);
  }

  public schedule() {
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      this.pump();
    });
  }

  public pause() {
    if (this.state.status !== RUN_STATUS.running) return;
    this.append({ type: EVENT.runPaused });
  }

  public resume() {
    if (this.state.status !== RUN_STATUS.paused) return;
    this.append({ type: EVENT.runResumed });
    this.schedule();
  }

  public async cancel() {
    if (isFinished(this.state) || this.cancelling) return;
    this.cancelling = true;
    for (const controller of this.running.values()) controller.abort(abortReason());
    for (const waiter of this.humanWaiters.values()) waiter.reject(abortReason());
    this.humanWaiters.clear();
    await Promise.allSettled([...this.executions]);
    this.append({ type: EVENT.runFinished, status: RUN_STATUS.cancelled });
    this.cancelling = false;
  }

  public resolveHuman(nodeId: string, resolution: HumanResolution) {
    const waiter = this.humanWaiters.get(nodeId);
    if (!waiter) throw new Error(`node "${nodeId}" is not waiting for a person`);
    this.humanWaiters.delete(nodeId);
    this.append({ type: EVENT.humanResolved, nodeId, resolution });
    waiter.resolve(resolution);
  }

  public applyPatch(patch: Patch): PatchResult {
    const before = this.pipeline;
    const check = checkPatch(before, patch, this.deps.registry);
    if (!check.ok) return check;
    const { after, stale } = check;
    this.append({
      type: EVENT.configPatched,
      fromVersion: before.version,
      toVersion: after.version,
      ops: patch.ops,
      policy: patch.policy,
      stale,
      diff: diffPipelines(before, after),
    });
    if (patch.policy === PATCH_POLICY.abortNow) {
      for (const id of stale) {
        this.running.get(id)?.abort(abortReason());
        this.humanWaiters.get(id)?.reject(abortReason());
        this.humanWaiters.delete(id);
      }
    }
    this.schedule();
    return { ok: true, version: after.version, stale };
  }

  private record(event: RunEvent) {
    this.current = reduce(this.current, event);
    this.events.push(event);
    this.writes = this.writes
      .then(() => this.deps.store.append(event))
      .catch((error: unknown) => {
        this.storeError ??= error;
      });
    const update = { event, state: this.current };
    for (const listener of this.listeners) listener(update);
    this.observe(update);
  }

  /** Telemetry and the like: never allowed to break or hold up the run. */
  private observe(update: RunUpdate) {
    const observer = this.deps.observer;
    if (!observer) return;
    try {
      observer({ ...update, runId: this.runId, log: this.events });
    } catch {
      // An observer's failure is its own; the run goes on.
    }
  }

  private busy(nodeId: string) {
    return this.running.has(nodeId) || this.launching.has(nodeId);
  }

  private pump() {
    if (this.cancelling || this.state.status !== RUN_STATUS.running) return;
    const order = topologicalOrder(this.pipeline) ?? [];
    let progressed = false;
    for (const nodeId of order) {
      const node = this.state.nodes[nodeId];
      if (!node || !RUNNABLE.has(node.status) || this.busy(nodeId)) continue;
      const ready = readiness({
        pipeline: this.pipeline,
        state: this.state,
        nodeId,
        valueOfArtifact: (id) => this.artifacts.get(id)?.value,
      });
      if (ready.state === READINESS.skip) {
        this.append({ type: EVENT.nodeSkipped, nodeId });
        progressed = true;
      } else if (ready.state === READINESS.ready && this.running.size + this.launching.size < this.deps.concurrency) {
        this.launch(nodeId, ready.inputs);
        progressed = true;
      }
    }
    // A pass that changed something (a skip makes its successors decidable) is followed by another;
    // the run finishes on the first pass that finds nothing to do and nothing in flight.
    const idle = this.running.size === 0 && this.launching.size === 0 && this.humanWaiters.size === 0;
    if (progressed) this.schedule();
    else if (idle) this.finish();
  }

  private finish() {
    const statuses = Object.values(this.state.nodes).map((node) => node.status);
    const failed = statuses.some((status) => status === NODE_STATUS.failed || RUNNABLE.has(status));
    this.append({ type: EVENT.runFinished, status: failed ? RUN_STATUS.failed : RUN_STATUS.succeeded });
  }

  private launch(nodeId: string, inputs: Record<string, ArtifactRef>) {
    this.launching.add(nodeId);
    const execution = this.execute(nodeId, inputs).finally(() => {
      this.launching.delete(nodeId);
      this.running.delete(nodeId);
      this.executions.delete(execution);
      this.schedule();
    });
    this.executions.add(execution);
  }

  private node(nodeId: string): NodeRunState {
    return this.state.nodes[nodeId] as NodeRunState;
  }

  private async execute(nodeId: string, refs: Record<string, ArtifactRef>) {
    const pipeline = this.pipeline;
    const spec = pipeline.nodes.find((node) => node.id === nodeId) as NodeSpec;
    const attempt = this.node(nodeId).attempt + 1;
    let kind: NodeKind<Record<string, unknown>>;
    let config: Record<string, unknown>;
    try {
      kind = this.deps.registry.get(spec.kind);
      config = kind.configSchema.parse(spec.config);
    } catch (error) {
      this.append({ type: EVENT.nodeStarted, nodeId, attempt, version: pipeline.version, cacheKey: "" });
      this.append({ type: EVENT.nodeFailed, nodeId, attempt, error: message(error), aborted: false });
      return;
    }
    const inputsHashes = Object.fromEntries(Object.entries(refs).map(([port, ref]) => [port, ref.contentHash]));
    const scope = this.deps.cacheScope;
    const cacheKey = await hashOf({
      kind: spec.kind,
      config: spec.config,
      inputs: inputsHashes,
      ...(scope ? { scope } : {}),
    });
    const configVersion = kind.configVersion?.(config);
    const versioned = configVersion === undefined ? {} : { configVersion };
    const lookup = { nodeId, attempt, cacheKey, version: pipeline.version, ...versioned };
    if (kind.cacheable && (await this.fromCache(lookup))) return;
    if (this.patchedWhileStarting(lookup)) return;

    const controller = new AbortController();
    this.running.set(nodeId, controller);
    this.launching.delete(nodeId);
    this.append({ type: EVENT.nodeStarted, nodeId, attempt, version: pipeline.version, cacheKey, ...versioned });
    try {
      const inputs = Object.fromEntries(
        Object.entries(refs).map(([port, ref]) => [port, this.artifacts.get(ref.id)?.value]),
      );
      const flags: string[] = [];
      const call = { nodeId, cacheKey, flags, attempt, config, inputs, signal: controller.signal };
      const result = await kind.execute(this.context(call));
      this.flushProgress(nodeId, attempt);
      controller.signal.throwIfAborted();
      await this.recordResult({
        nodeId,
        flags,
        attempt,
        kind,
        cacheKey,
        result,
        inputsHashes,
        version: pipeline.version,
      });
    } catch (error) {
      this.flushProgress(nodeId, attempt);
      this.append({
        type: EVENT.nodeFailed,
        nodeId,
        attempt,
        error: message(error),
        aborted: controller.signal.aborted,
      });
    }
  }

  /** One event per node per PROGRESS_THROTTLE_MS of clock time; the value held back goes out at completion. */
  private progressed(nodeId: string, attempt: number, progress: NodeProgress) {
    const now = this.deps.clock.now();
    const gate = this.progressGates.get(nodeId);
    if (!gate) return;
    if (now - gate.lastAt >= PROGRESS_THROTTLE_MS) {
      gate.lastAt = now;
      gate.pending = undefined;
      this.append({ type: EVENT.nodeProgressed, nodeId, attempt, progress });
    } else {
      gate.pending = progress;
    }
  }

  /** Unthrottled by design: the held-back value always goes out before the node's outcome. */
  private flushProgress(nodeId: string, attempt: number) {
    const gate = this.progressGates.get(nodeId);
    // A superseded attempt must not take the gate of the attempt that replaced it.
    if (gate?.attempt !== attempt) return;
    this.progressGates.delete(nodeId);
    if (gate.pending)
      this.append({ type: EVENT.nodeProgressed, nodeId, attempt: gate.attempt, progress: gate.pending });
  }

  /**
   * A patch that lands while a node is still starting (its key or its cache entry being looked up) marks
   * it stale: this start, under the old config, is dropped, and the node is launched again under the new.
   */
  private patchedWhileStarting(lookup: CacheLookup) {
    return this.state.currentVersion !== lookup.version && this.node(lookup.nodeId).status === NODE_STATUS.stale;
  }

  private async fromCache(lookup: CacheLookup) {
    const entry = await this.deps.store.getCacheEntry(lookup.cacheKey);
    if (!entry) return false;
    for (const ref of Object.values(entry.outputs)) {
      const artifact = this.artifacts.get(ref.id) ?? (await this.deps.store.getArtifact(ref.id));
      if (!artifact) return false;
      this.artifacts.set(artifact.id, artifact);
    }
    const { nodeId, attempt, cacheKey, configVersion } = lookup;
    // Not served, but not to run either: `execute` sees the same and gives way to the next launch.
    if (this.patchedWhileStarting(lookup)) return false;
    const versioned = configVersion === undefined ? {} : { configVersion };
    this.append({ type: EVENT.nodeStarted, nodeId, attempt, version: this.pipeline.version, cacheKey, ...versioned });
    // A gate answered from the cache still says what it decided: its verdict is part of the story.
    for (const ref of Object.values(entry.outputs)) {
      if (ref.type !== ARTIFACT_TYPE.verdict) continue;
      const verdict = this.artifacts.get(ref.id)?.value as Verdict | undefined;
      if (verdict) this.append({ type: EVENT.gateVerdict, nodeId, attempt, verdict });
    }
    this.append({
      type: EVENT.nodeSucceeded,
      nodeId,
      attempt,
      version: this.pipeline.version,
      outputs: entry.outputs,
      cacheHit: true,
      superseded: false,
    });
    return true;
  }

  private async storeArtifact(draft: ArtifactDraft, where: ArtifactSite) {
    const artifact = await makeArtifact({
      draft,
      producedBy: { runId: this.runId, nodeId: where.nodeId, attempt: where.attempt, port: where.port },
      inputsHashes: where.inputsHashes,
    });
    this.artifacts.set(artifact.id, artifact);
    await this.deps.store.putArtifact(artifact);
    return refOf(artifact);
  }

  private async recordResult(outcome: ExecutionOutcome) {
    const { nodeId, flags, attempt, kind, cacheKey, result, inputsHashes, version } = outcome;
    if ("retry" in result) {
      const target = String(this.pipeline.nodes.find((node) => node.id === nodeId)?.config.target);
      const reset = [...nodesBetween(this.pipeline, target, nodeId)].sort();
      if (reset.length === 0) throw new Error(`loop target "${target}" does not lead back to "${nodeId}"`);
      const feedback = await this.storeArtifact(result.retry.feedback, {
        nodeId,
        attempt,
        port: "feedback",
        inputsHashes,
      });
      this.append({
        type: EVENT.loopIterated,
        nodeId,
        target,
        iteration: this.node(nodeId).iterations + 1,
        reset,
        feedback,
      });
      return;
    }
    const outputs: Record<string, ArtifactRef> = {};
    for (const [port, draft] of Object.entries(result.outputs)) {
      outputs[port] = await this.storeArtifact(draft, { nodeId, attempt, port, inputsHashes });
    }
    const superseded = this.state.nodes[nodeId]?.invalidated ?? false;
    this.append({
      type: EVENT.nodeSucceeded,
      nodeId,
      attempt,
      version,
      outputs,
      cacheHit: false,
      superseded,
      ...(flags.length > 0 ? { flags } : {}),
    });
    // An approximate answer is never cached: it was not produced for this key.
    if (kind.cacheable && flags.length === 0) {
      await this.deps.store.putCacheEntry({
        key: cacheKey,
        outputs,
        producedBy: { runId: this.runId, nodeId },
        storedAt: this.deps.clock.now(),
      });
    }
  }

  private context(call: ContextRequest): ExecutionContext<Record<string, unknown>> {
    const { nodeId, cacheKey, flags, attempt, config, inputs, signal } = call;
    const flag = (name: string) => {
      if (!flags.includes(name)) flags.push(name);
    };
    this.progressGates.set(nodeId, { lastAt: this.deps.clock.now(), attempt, pending: undefined });
    const priority = typeof config.priority === "number" ? config.priority : 0;
    const context: ExecutionContext<Record<string, unknown>> = {
      runId: this.runId,
      nodeId,
      config,
      inputs,
      runInputs: this.state.inputs,
      attempt,
      iteration: this.node(nodeId).iterations,
      gateway: this.metered(this.deps.queue.bind({ signal, priority, tag: { runId: this.runId, nodeId, cacheKey } }), {
        nodeId,
        attempt,
        signal,
        flag,
      }),
      signal,
      emitToken: (text) => this.append({ type: EVENT.tokenStreamed, nodeId, attempt, text }),
      emitVerdict: (verdict) => this.append({ type: EVENT.gateVerdict, nodeId, attempt, verdict }),
      emitProgress: (progress) => this.progressed(nodeId, attempt, progress),
      flag,
      requestHuman: (payload) => this.requestHuman(nodeId, payload, signal),
      tool: (name) => {
        const tool = this.deps.tools[name];
        if (!tool) throw new Error(`no tool named "${name}"`);
        const { toolContext } = this.deps;
        if (!toolContext) return tool;
        return (request) => tool({ ...request, context: toolContext() });
      },
      invoke: (request: InvokeRequest) => this.invoke(request, context),
    };
    return context;
  }

  /**
   * Records every chat call that ends with an answer as a ModelCalled event (the trace's model spans),
   * and asks again for a JSON answer that came back incomplete (see JSON_REASK). The step only sees the
   * answer that was kept; when every ask fails, that is the last incomplete one, and the step is flagged.
   */
  private metered(gateway: BoundGateway, call: MeteredCall): BoundGateway {
    const record = (request: ChatRequest, final: ChatFinal, retried: boolean) =>
      this.append({
        type: EVENT.modelCalled,
        nodeId: call.nodeId,
        attempt: call.attempt,
        model: final.model ?? request.model,
        provider: final.provider,
        promptTokens: final.usage.promptTokens,
        completionTokens: final.usage.completionTokens,
        firstTokenMs: final.timings.firstTokenMs,
        totalMs: final.timings.totalMs,
        ...(retried ? { retried } : {}),
        ...(request.replayKey !== undefined ? { replayKey: request.replayKey } : {}),
      });
    return {
      ...gateway,
      async *chat(request: ChatRequest) {
        let ask = request;
        let kept: ChatFinal | undefined;
        for (let asked = 1; asked <= JSON_REASK.asks; asked += 1) {
          let final: ChatFinal | undefined;
          try {
            for await (const event of gateway.chat(ask)) {
              if (event.type === CHAT_EVENT.final) final = event;
              else yield event;
            }
          } catch (error) {
            // Asking again is a favour: when it fails (the larger limit does not fit the model's window),
            // the answer already in hand stands. A first ask that fails, or an abort, is the step's.
            if (!kept || call.signal.aborted) throw error;
            break;
          }
          if (!final) break;
          kept = final;
          const again = final.incomplete === true && asked < JSON_REASK.asks;
          record(ask, final, again);
          if (!again) break;
          ask = {
            ...ask,
            seed: ask.seed + 1,
            maxTokens: ask.maxTokens * JSON_REASK.tokenGrowth,
            temperature: ask.temperature + JSON_REASK.temperatureStep,
          };
        }
        if (!kept) return;
        if (kept.incomplete) call.flag(NODE_FLAG.incompleteAnswer);
        yield kept;
      },
    };
  }

  private async invoke(request: InvokeRequest, parent: ExecutionContext<Record<string, unknown>>) {
    const kind = this.deps.registry.get(request.kind);
    const config = kind.configSchema.parse(request.config);
    const result = await kind.execute({ ...parent, config, inputs: request.inputs });
    if ("retry" in result) throw new Error(`kind "${request.kind}" cannot retry inside a fanout`);
    return result.outputs;
  }

  private requestHuman(nodeId: string, payload: unknown, signal: AbortSignal) {
    return new Promise<HumanResolution>((resolve, reject) => {
      this.humanWaiters.set(nodeId, { resolve, reject });
      signal.addEventListener("abort", () => {
        this.humanWaiters.delete(nodeId);
        reject(abortReason());
      });
      this.append({ type: EVENT.humanRequested, nodeId, payload });
    });
  }
}
