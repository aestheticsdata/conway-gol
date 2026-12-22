// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { ArtifactProducer, ArtifactRef, RunEvent, RunState } from "@engine/events/interfaces/eventTypes";
import type { ModelGateway } from "@engine/gateway/interfaces/gatewayTypes";
import type {
  ArtifactDraft,
  HumanResolution,
  NodeKind,
  NodeProgress,
  NodeResult,
  Tool,
  ToolContext,
} from "@engine/kinds/interfaces/kindTypes";
import type { NodeKindRegistry } from "@engine/kinds/registry";
import type { Patch } from "@engine/patch/interfaces/patchTypes";
import type { READINESS } from "@engine/runtime/constants";
import type { GatewayQueue } from "@engine/runtime/GatewayQueue";
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";
import type { RunStore } from "@engine/store/interfaces/storeTypes";

export interface Waiter {
  priority: number;
  arrival: number;
  grant: () => void;
}

export interface Clock {
  now(): number;
}

export interface IdSource {
  next(): string;
}

export interface EngineOptions {
  registry: NodeKindRegistry;
  gateway: ModelGateway;
  store: RunStore;
  tools?: Record<string, Tool>;
  /** Read at every tool call: what the tool is told about the run (the active provider). */
  toolContext?: () => ToolContext;
  /** Nodes running at once (model calls still go one at a time through the GPU queue). */
  concurrency?: number;
  clock?: Clock;
  ids?: IdSource;
  /**
   * Sees every event of every run, after the run's own listeners. For what watches the engine as a
   * whole (telemetry): it must return at once, and whatever it throws is swallowed.
   */
  observer?: RunObserver | undefined;
}

/** One event as an observer of the whole engine sees it: which run, the event, and the run so far. */
export interface RunObservation extends RunUpdate {
  runId: string;
  log: readonly RunEvent[];
}

export type RunObserver = (observation: RunObservation) => void;

export interface StartRunRequest {
  pipeline: unknown;
  inputs: Record<string, unknown>;
}

export interface RunUpdate {
  event: RunEvent;
  state: RunState;
}

export type RunListener = (update: RunUpdate) => void;

export type PatchResult = { ok: true; version: number; stale: string[] } | { ok: false; issues: string[] };

export interface ForkRequest {
  runId: string;
  atEventIndex: number;
  patch?: Patch;
}

export interface RunOptions {
  runId: string;
  pipeline?: PipelineSpec;
}

export interface ReadinessQuery {
  pipeline: PipelineSpec;
  state: RunState;
  nodeId: string;
  /** Value of an artifact already in memory (conditions need values, readiness must stay synchronous). */
  valueOfArtifact: (id: string) => unknown;
}

export type Readiness =
  | { state: typeof READINESS.ready; inputs: Record<string, ArtifactRef> }
  | { state: typeof READINESS.wait }
  | { state: typeof READINESS.skip };

export interface ArtifactRequest {
  draft: ArtifactDraft;
  producedBy: ArtifactProducer;
  inputsHashes: Record<string, string>;
}

export interface HumanWaiter {
  resolve: (resolution: HumanResolution) => void;
  reject: (reason: unknown) => void;
}

export interface RunDependencies {
  registry: NodeKindRegistry;
  store: RunStore;
  queue: GatewayQueue;
  tools: Record<string, Tool>;
  toolContext: (() => ToolContext) | undefined;
  clock: Clock;
  concurrency: number;
  observer: RunObserver | undefined;
  /**
   * Mixed into every cache key when set: answers from one model source (Replay's recordings) are never
   * served to another (a model running live). Empty keeps the keys the recordings were made with.
   */
  cacheScope: string;
}

export interface CacheLookup {
  nodeId: string;
  attempt: number;
  cacheKey: string;
  /** The pipeline version the node is starting under. */
  version: number;
  configVersion?: string;
}

export interface ArtifactSite {
  nodeId: string;
  attempt: number;
  port: string;
  inputsHashes: Record<string, string>;
}

export interface ExecutionOutcome {
  nodeId: string;
  flags: string[];
  attempt: number;
  kind: NodeKind<Record<string, unknown>>;
  cacheKey: string;
  result: NodeResult;
  inputsHashes: Record<string, string>;
  version: number;
}

/** Which execution a metered model call belongs to. */
export interface MeteredCall {
  nodeId: string;
  attempt: number;
  signal: AbortSignal;
  /** Flags the execution (see `ExecutionContext.flag`). */
  flag: (name: string) => void;
}

/** A fork's options: a patch applied before it continues, and whether it starts paused (to edit first). */
export interface ForkOptions {
  patch?: Patch | undefined;
  paused?: boolean | undefined;
  /** Applies again, before `patch`, every edit the parent made after the fork point: the child runs the parent's pipeline as it stands. */
  keepEdits?: boolean | undefined;
}

/** What the throttle keeps per running node: when it last emitted and the value it held back. */
export interface ProgressGate {
  lastAt: number;
  attempt: number;
  pending: NodeProgress | undefined;
}

export interface ContextRequest {
  nodeId: string;
  cacheKey: string;
  flags: string[];
  attempt: number;
  config: Record<string, unknown>;
  inputs: Record<string, unknown>;
  signal: AbortSignal;
}
