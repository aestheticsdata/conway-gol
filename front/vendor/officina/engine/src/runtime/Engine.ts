// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { EVENT, NODE_STATUS } from "@engine/events/constants";
import { isFinished, replayLog } from "@engine/events/reduce";
import { checkPatch } from "@engine/patch/checkPatch";
import { GatewayQueue } from "@engine/runtime/GatewayQueue";
import { RunController } from "@engine/runtime/RunController";
import { validatePipeline } from "@engine/spec/validate";

import type { Artifact, ArtifactRef, RunEvent, RunExport, RunState } from "@engine/events/interfaces/eventTypes";
import type { HumanResolution } from "@engine/kinds/interfaces/kindTypes";
import type { Patch } from "@engine/patch/interfaces/patchTypes";
import type {
  EngineOptions,
  ForkOptions,
  RunDependencies,
  RunListener,
  StartRunRequest,
} from "@engine/runtime/interfaces/runtimeTypes";
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";

const DEFAULT_CONCURRENCY = 4;

export const RUN_EXPORT_FORMAT = "officina.run" as const;

/** The patch a ConfigPatched event applied, as one to apply again. */
function editIn(event: RunEvent): Patch[] {
  return event.type === EVENT.configPatched ? [{ ops: event.ops, policy: event.policy }] : [];
}

function refsIn(event: RunEvent): ArtifactRef[] {
  if (event.type === EVENT.nodeSucceeded) return Object.values(event.outputs);
  if (event.type === EVENT.loopIterated) return [event.feedback];
  return [];
}

// The engine's public face. Pure TypeScript, no DOM, nothing about any provider: the gateway, the
// store, the tools, the clock and the ids are all injected.
export class Engine {
  private readonly deps: RunDependencies;
  private readonly ids: EngineOptions["ids"];
  private readonly runs = new Map<string, RunController>();

  constructor(options: EngineOptions) {
    this.deps = {
      registry: options.registry,
      store: options.store,
      queue: new GatewayQueue(options.gateway),
      tools: options.tools ?? {},
      toolContext: options.toolContext,
      clock: options.clock ?? { now: () => Date.now() },
      concurrency: options.concurrency ?? DEFAULT_CONCURRENCY,
      observer: options.observer,
      cacheScope: "",
    };
    this.ids = options.ids;
  }

  public get registry() {
    return this.deps.registry;
  }

  /** Validates the pipeline, starts it and returns the run id. */
  public startRun(request: StartRunRequest) {
    const validation = validatePipeline(request.pipeline, this.deps.registry);
    if (!validation.ok) throw new Error(`invalid pipeline:\n  ${validation.issues.join("\n  ")}`);
    const run = this.create();
    run.append({ type: EVENT.runStarted, pipeline: validation.pipeline, inputs: request.inputs });
    run.schedule();
    return run.runId;
  }

  /**
   * Where model answers come from now ("" for the default). Cache entries made under another scope are
   * never reused: going live must run the model, not replay what the recordings said.
   */
  public setCacheScope(scope: string) {
    this.deps.cacheScope = scope;
  }

  /** Changes the pipeline of a run in flight (the headline feature). */
  public applyPatch(runId: string, patch: Patch) {
    return this.run(runId).applyPatch(patch);
  }

  public pause(runId: string) {
    this.run(runId).pause();
  }

  public resume(runId: string) {
    this.run(runId).resume();
  }

  public cancel(runId: string) {
    return this.run(runId).cancel();
  }

  public resolveHuman(runId: string, nodeId: string, resolution: HumanResolution) {
    this.run(runId).resolveHuman(nodeId, resolution);
  }

  /**
   * A new run that reuses the parent's log up to `atEventIndex` (exclusive), then continues, with
   * the patch applied first when one is given (after the parent's own later edits, with `keepEdits`).
   * Completed upstream work is taken from the log. A paused fork waits for `resume`, so it can be
   * changed before anything reruns ("Fork from here").
   */
  public async fork(runId: string, atEventIndex: number, options: ForkOptions = {}) {
    const { patch, paused, keepEdits } = options;
    const parent = this.runs.get(runId);
    const events = parent ? [...parent.log] : await this.deps.store.loadRun(runId);
    if (atEventIndex < 1 || atEventIndex > events.length) {
      throw new Error(`run ${runId} has ${events.length} events: cannot fork at ${atEventIndex}`);
    }
    const prefix = events.slice(0, atEventIndex);
    // The edits the parent made after the fork point (when kept), then the new one, in order.
    const kept = keepEdits ? events.slice(atEventIndex).flatMap(editIn) : [];
    const patches = patch ? [...kept, patch] : kept;
    // Checked before the child exists: a refused fork leaves no run behind, in memory or in the store.
    const forkedFrom = replayLog(prefix);
    let pipeline = forkedFrom.versions[forkedFrom.currentVersion] as PipelineSpec;
    for (const next of patches) {
      const check = checkPatch(pipeline, next, this.deps.registry);
      if (!check.ok) throw new Error(`fork patch refused:\n  ${check.issues.join("\n  ")}`);
      pipeline = check.after;
    }
    const child = this.create();
    for (const event of prefix) {
      for (const ref of refsIn(event)) {
        const artifact = parent?.artifact(ref.id) ?? (await this.deps.store.getArtifact(ref.id));
        if (artifact) child.remember(artifact);
      }
    }
    for (const event of prefix) child.adopt(event);
    child.append({ type: EVENT.runForked, parentRunId: runId, atEventIndex });
    for (const next of patches) child.applyPatch(next);
    if (paused) child.pause();
    child.schedule();
    return child.runId;
  }

  /** The run as one portable object: its log and every artifact the log refers to. */
  public async exportRun(runId: string): Promise<RunExport> {
    const run = this.run(runId);
    await run.flush();
    const artifacts = new Map<string, Artifact>();
    for (const event of run.log) {
      for (const ref of refsIn(event)) {
        const artifact = run.artifact(ref.id) ?? (await this.deps.store.getArtifact(ref.id));
        if (artifact) artifacts.set(artifact.id, artifact);
      }
    }
    return {
      format: RUN_EXPORT_FORMAT,
      version: 1,
      runId,
      exportedAt: this.deps.clock.now(),
      events: structuredClone([...run.log]),
      artifacts: structuredClone([...artifacts.values()]),
    };
  }

  /**
   * Loads an exported run (a shared file, a fixture) as a stopped run: its log and artifacts, nothing
   * scheduled. It keeps its id, so a fork of it names it as the parent; a run already here is refused.
   */
  public importRun(run: RunExport) {
    if (this.runs.has(run.runId)) throw new Error(`run ${run.runId} is already in this engine`);
    if (run.events[0]?.type !== EVENT.runStarted) throw new Error("an exported run starts with RunStarted");
    const controller = new RunController(run.runId, this.deps);
    this.runs.set(run.runId, controller);
    for (const artifact of run.artifacts) controller.remember(artifact);
    for (const event of run.events) controller.adopt(event);
    return run.runId;
  }

  /** An artifact this run produced or reused, from memory (the inspector's output tab). */
  public getArtifact(runId: string, id: string) {
    return this.run(runId).artifact(id);
  }

  public getState(runId: string): RunState {
    return this.run(runId).state;
  }

  public getEvents(runId: string): readonly RunEvent[] {
    return this.run(runId).log;
  }

  public subscribe(runId: string, listener: RunListener) {
    return this.run(runId).subscribe(listener);
  }

  /** Resolves with the state once `predicate` holds (immediately if it already does). */
  public until(runId: string, predicate: (state: RunState) => boolean) {
    const run = this.run(runId);
    if (predicate(run.state)) return Promise.resolve(run.state);
    return new Promise<RunState>((resolve) => {
      const stop = run.subscribe(({ state }) => {
        if (!predicate(state)) return;
        stop();
        resolve(state);
      });
    });
  }

  public whenFinished(runId: string) {
    return this.until(runId, isFinished);
  }

  public whenWaitingForHuman(runId: string, nodeId: string) {
    return this.until(runId, (state) => state.nodes[nodeId]?.status === NODE_STATUS.waitingHuman);
  }

  /** Waits until the store holds every event of the run so far. */
  public flush(runId: string) {
    return this.run(runId).flush();
  }

  private create() {
    const runId = this.ids?.next() ?? crypto.randomUUID();
    const run = new RunController(runId, this.deps);
    this.runs.set(runId, run);
    return run;
  }

  private run(runId: string) {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`no run ${runId} in this engine`);
    return run;
  }
}
