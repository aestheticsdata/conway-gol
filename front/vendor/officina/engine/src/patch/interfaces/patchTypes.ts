// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { PATCH_OP, PATCH_POLICY } from "@engine/patch/constants";
import type { EdgeSpec, NodeSpec, PipelineSpec } from "@engine/spec/interfaces/specTypes";

export type PatchPolicy = (typeof PATCH_POLICY)[keyof typeof PATCH_POLICY];

export interface SetConfigOp {
  op: typeof PATCH_OP.setConfig;
  nodeId: string;
  /** Keys into the node's config; `["prompt", "template"]`. */
  path: string[];
  value: unknown;
}

export interface AddNodeOp {
  op: typeof PATCH_OP.addNode;
  node: NodeSpec;
}

export interface RemoveNodeOp {
  op: typeof PATCH_OP.removeNode;
  nodeId: string;
}

export interface AddEdgeOp {
  op: typeof PATCH_OP.addEdge;
  edge: EdgeSpec;
}

export interface RemoveEdgeOp {
  op: typeof PATCH_OP.removeEdge;
  from: string;
  to: string;
}

/** Splices a node into an existing edge (inserting a gate): from → node.inPort, node.outPort → to. */
export interface InsertOnEdgeOp {
  op: typeof PATCH_OP.insertOnEdge;
  from: string;
  to: string;
  node: NodeSpec;
  inPort: string;
  outPort: string;
}

export type PatchOp = SetConfigOp | AddNodeOp | RemoveNodeOp | AddEdgeOp | RemoveEdgeOp | InsertOnEdgeOp;

export interface Patch {
  ops: PatchOp[];
  policy: PatchPolicy;
}

export interface ConfigChange {
  nodeId: string;
  path: string[];
  before: unknown;
  after: unknown;
}

export interface PatchDiff {
  addedNodes: string[];
  removedNodes: string[];
  changedConfig: ConfigChange[];
  addedEdges: string[];
  removedEdges: string[];
}

/** A patch checked against a pipeline: the pipeline it gives and the nodes it makes stale, or why it does not apply. */
export type PatchCheck = { ok: true; after: PipelineSpec; stale: string[] } | { ok: false; issues: string[] };
