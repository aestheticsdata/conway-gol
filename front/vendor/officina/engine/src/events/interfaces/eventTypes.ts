// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { EVENT, NODE_STATUS, RUN_STATUS } from "@engine/events/constants";
import type { HumanResolution, NodeProgress, Verdict } from "@engine/kinds/interfaces/kindTypes";
import type { PatchDiff, PatchOp, PatchPolicy } from "@engine/patch/interfaces/patchTypes";
import type { RUN_EXPORT_FORMAT } from "@engine/runtime/Engine";
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";

export type RunStatus = (typeof RUN_STATUS)[keyof typeof RUN_STATUS];
export type NodeStatus = (typeof NODE_STATUS)[keyof typeof NODE_STATUS];
export type FinalStatus = Exclude<RunStatus, typeof RUN_STATUS.running | typeof RUN_STATUS.paused>;

export interface ArtifactRef {
  id: string;
  contentHash: string;
  type: string;
}

export interface Artifact extends ArtifactRef {
  value: unknown;
  producedBy: ArtifactProducer;
  /** Content hashes of the inputs it was made from, by port. */
  inputsHashes: Record<string, string>;
}

export interface ArtifactProducer {
  runId: string;
  nodeId: string;
  attempt: number;
  port: string;
}

interface EventBase {
  runId: string;
  /** Index in the run's log. */
  seq: number;
  /** Milliseconds since the epoch, from the engine's clock. */
  at: number;
}

export interface RunStarted extends EventBase {
  type: typeof EVENT.runStarted;
  pipeline: PipelineSpec;
  inputs: Record<string, unknown>;
}

export interface NodeStarted extends EventBase {
  type: typeof EVENT.nodeStarted;
  nodeId: string;
  attempt: number;
  version: number;
  cacheKey: string;
  /** The version the node's kind declares for its config (`NodeKind.configVersion`); absent when it declares none. */
  configVersion?: string;
}

export interface TokenStreamed extends EventBase {
  type: typeof EVENT.tokenStreamed;
  nodeId: string;
  attempt: number;
  text: string;
}

/** One model call finished: what the trace needs and the tokens alone cannot say. */
export interface ModelCalled extends EventBase {
  type: typeof EVENT.modelCalled;
  nodeId: string;
  attempt: number;
  model: string;
  /** The provider that answered (replay, browser, local), when the gateway says. */
  provider?: string | undefined;
  promptTokens: number;
  completionTokens: number;
  firstTokenMs: number;
  totalMs: number;
  /** The answer was incomplete JSON and the model was asked again: the step used a later answer. */
  retried?: boolean | undefined;
  /** What the call answered for (the request's `replayKey`), when the step said: Replay matches on it. */
  replayKey?: string | undefined;
}

export interface NodeProgressed extends EventBase {
  type: typeof EVENT.nodeProgressed;
  nodeId: string;
  attempt: number;
  progress: NodeProgress;
}

export interface NodeSucceeded extends EventBase {
  type: typeof EVENT.nodeSucceeded;
  nodeId: string;
  attempt: number;
  version: number;
  outputs: Record<string, ArtifactRef>;
  cacheHit: boolean;
  /** Finished after a patch invalidated it (finish-then-rerun): recorded, then queued again. */
  superseded: boolean;
  /** Marks the execution raised (e.g. "approximate-replay"). */
  flags?: string[];
}

export interface NodeFailed extends EventBase {
  type: typeof EVENT.nodeFailed;
  nodeId: string;
  attempt: number;
  error: string;
  aborted: boolean;
}

export interface NodeSkipped extends EventBase {
  type: typeof EVENT.nodeSkipped;
  nodeId: string;
}

export interface GateVerdict extends EventBase {
  type: typeof EVENT.gateVerdict;
  nodeId: string;
  attempt: number;
  verdict: Verdict;
}

export interface HumanRequested extends EventBase {
  type: typeof EVENT.humanRequested;
  nodeId: string;
  payload: unknown;
}

export interface HumanResolved extends EventBase {
  type: typeof EVENT.humanResolved;
  nodeId: string;
  resolution: HumanResolution;
}

export interface LoopIterated extends EventBase {
  type: typeof EVENT.loopIterated;
  nodeId: string;
  target: string;
  /** The retry this starts: 1 for the first retry. */
  iteration: number;
  /** Nodes sent back to queued: the target, everything between it and the loop, the loop. */
  reset: string[];
  feedback: ArtifactRef;
}

export interface ConfigPatched extends EventBase {
  type: typeof EVENT.configPatched;
  fromVersion: number;
  toVersion: number;
  ops: PatchOp[];
  policy: PatchPolicy;
  stale: string[];
  diff: PatchDiff;
}

export interface RunPaused extends EventBase {
  type: typeof EVENT.runPaused;
}

export interface RunResumed extends EventBase {
  type: typeof EVENT.runResumed;
}

export interface RunForked extends EventBase {
  type: typeof EVENT.runForked;
  parentRunId: string;
  atEventIndex: number;
}

export interface RunFinished extends EventBase {
  type: typeof EVENT.runFinished;
  status: FinalStatus;
}

export type RunEvent =
  | RunStarted
  | NodeStarted
  | TokenStreamed
  | ModelCalled
  | NodeProgressed
  | NodeSucceeded
  | NodeFailed
  | NodeSkipped
  | GateVerdict
  | HumanRequested
  | HumanResolved
  | LoopIterated
  | ConfigPatched
  | RunPaused
  | RunResumed
  | RunForked
  | RunFinished;

/** An event before the engine stamps it with runId, seq and at. */
export type EventDraft = RunEvent extends infer Event
  ? Event extends RunEvent
    ? Omit<Event, keyof EventBase>
    : never
  : never;

export interface NodeRunState {
  status: NodeStatus;
  /** Attempts started so far (an attempt is one execution or cache lookup). */
  attempt: number;
  /** Pipeline version its current outputs were produced under. */
  version?: number;
  cacheKey?: string;
  cacheHit: boolean;
  outputs: Record<string, ArtifactRef>;
  /** Outputs it had before a patch or a retry cleared them, kept for the diff. */
  previousOutputs: Record<string, ArtifactRef>;
  /** Tokens streamed in the current attempt, and their text. */
  tokens: number;
  stream: string;
  error?: string | undefined;
  verdict?: Verdict | undefined;
  /** The last progress the running node reported. */
  progress?: NodeProgress | undefined;
  human?: unknown;
  resolution?: HumanResolution | undefined;
  /** A patch made it stale while it was running. */
  invalidated: boolean;
  flags: string[];
  /** Loop nodes: retries asked for so far, and the latest feedback. */
  iterations: number;
  feedback?: ArtifactRef;
  startedAt?: number;
  finishedAt?: number;
}

/** A whole run, portable: the replay format, the export/import format, the fixture format. */
export interface RunExport {
  format: typeof RUN_EXPORT_FORMAT;
  version: 1;
  runId: string;
  exportedAt: number;
  events: RunEvent[];
  artifacts: Artifact[];
}

export interface RunState {
  runId: string;
  parentRunId?: string;
  forkedAt?: number | undefined;
  status: RunStatus;
  versions: Record<number, PipelineSpec>;
  currentVersion: number;
  inputs: Record<string, unknown>;
  nodes: Record<string, NodeRunState>;
  eventCount: number;
  startedAt: number;
  finishedAt?: number | undefined;
}
