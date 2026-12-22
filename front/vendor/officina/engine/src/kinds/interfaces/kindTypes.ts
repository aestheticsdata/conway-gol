// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { BoundGateway } from "@engine/gateway/interfaces/gatewayTypes";
import type { HUMAN_DECISION } from "@engine/kinds/constants";
import type { PortSpec } from "@engine/spec/interfaces/specTypes";
import type { z } from "zod";

export interface ArtifactDraft {
  type: string;
  value: unknown;
}

export interface Verdict {
  pass: boolean;
  score?: number;
  reasons: string[];
  evidence?: unknown;
}

export type HumanDecision = (typeof HUMAN_DECISION)[keyof typeof HUMAN_DECISION];

export interface HumanResolution {
  decision: HumanDecision;
  /** The edited value, for edit-and-approve. */
  value?: unknown;
  note?: string;
}

export interface NodePorts {
  in: PortSpec[];
  out: PortSpec[];
}

export interface InvokeRequest {
  kind: string;
  config: Record<string, unknown>;
  inputs: Record<string, unknown>;
}

export type Tool = (request: ToolRequest) => Promise<unknown> | unknown;

/** What the engine tells a tool about the run it serves: the active provider (a tool may answer from a recording under replay). */
export interface ToolContext {
  provider: string;
}

export interface ToolRequest {
  inputs: Record<string, unknown>;
  args: Record<string, unknown>;
  /** Present when the engine was given a `toolContext`. */
  context?: ToolContext;
}

/** How far a running node is through its own work (reads aligned, variants scored). */
export interface NodeProgress {
  done: number;
  total: number;
  unit: string;
  detail?: Record<string, number>;
}

export interface ExecutionContext<Config> {
  runId: string;
  nodeId: string;
  config: Config;
  /** Input values by port name; a port with nothing on it is absent. */
  inputs: Record<string, unknown>;
  /** The run's own inputs (what `input` nodes read). */
  runInputs: Record<string, unknown>;
  attempt: number;
  /** For a loop: how many retries it has already asked for. */
  iteration: number;
  gateway: BoundGateway;
  signal: AbortSignal;
  emitToken(text: string): void;
  emitVerdict(verdict: Verdict): void;
  /** Reports how far this node is; the engine keeps at most one event per node per PROGRESS_THROTTLE_MS. */
  emitProgress(progress: NodeProgress): void;
  /** Marks this execution for the UI (e.g. "approximate-replay"); recorded on NodeSucceeded. */
  flag(name: string): void;
  requestHuman(payload: unknown): Promise<HumanResolution>;
  tool(name: string): Tool;
  /** Run another kind inline (fanout maps an inner kind over a list). */
  invoke(request: InvokeRequest): Promise<Record<string, ArtifactDraft>>;
}

export interface Outputs {
  outputs: Record<string, ArtifactDraft>;
}

/** Only a loop answers this way: retry the target with this feedback. */
export interface RetryRequest {
  retry: { feedback: ArtifactDraft };
}

export type NodeResult = Outputs | RetryRequest;

export interface NodeKind<Config = Record<string, unknown>> {
  kind: string;
  description: string;
  configSchema: z.ZodType<Config>;
  /** The ports a new node of this kind starts with; the node spec may refine them. */
  defaultPorts(config: Config): NodePorts;
  /** A cache hit may stand in for running it: deterministic given config and inputs. */
  cacheable: boolean;
  execute(context: ExecutionContext<Config>): Promise<NodeResult>;
  /** One line for the node card and the inspector. */
  summarize(outputs: Record<string, unknown>): string;
  /** The version of the data this config carries (a rule set's), recorded on every start; none when absent. */
  configVersion?(config: Config): string | undefined;
}

export type AnyNodeKind = NodeKind<never>;
