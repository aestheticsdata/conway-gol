// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { canonicalJson } from "@engine/cache/canonical";
import { PATCH_OP } from "@engine/patch/constants";
import { valueAt } from "@engine/spec/condition";
import { downstreamOf, parsePortRef } from "@engine/spec/graph";

import type { InsertOnEdgeOp, PatchDiff, PatchOp, RemoveEdgeOp } from "@engine/patch/interfaces/patchTypes";
import type { EdgeSpec, NodeSpec, PipelineSpec } from "@engine/spec/interfaces/specTypes";

/** `value` at `path` in a copy of `target`; an array on the way stays an array (`["stages", "2", …]`). */
function setIn(target: Record<string, unknown>, path: string[], value: unknown): Record<string, unknown> {
  const [key, ...rest] = path;
  if (key === undefined) return value as Record<string, unknown>;
  const child = (target[key] ?? {}) as Record<string, unknown>;
  const next = rest.length === 0 ? value : setIn(child, rest, value);
  if (!Array.isArray(target)) return { ...target, [key]: next };
  const copy = [...target];
  copy[Number(key)] = next;
  return copy as unknown as Record<string, unknown>;
}

const edgeKey = (edge: EdgeSpec) => `${edge.from}→${edge.to}`;

function requireNode(nodes: NodeSpec[], nodeId: string) {
  const node = nodes.find((candidate) => candidate.id === nodeId);
  if (!node) throw new Error(`no node "${nodeId}"`);
  return node;
}

function requireEdge(edges: EdgeSpec[], op: RemoveEdgeOp | InsertOnEdgeOp) {
  const edge = edges.find((candidate) => candidate.from === op.from && candidate.to === op.to);
  if (!edge) throw new Error(`no edge ${op.from} → ${op.to}`);
  return edge;
}

function applyOne(pipeline: PipelineSpec, op: PatchOp): PipelineSpec {
  switch (op.op) {
    case PATCH_OP.setConfig: {
      const node = requireNode(pipeline.nodes, op.nodeId);
      const updated = { ...node, config: setIn(node.config, op.path, op.value) };
      return { ...pipeline, nodes: pipeline.nodes.map((candidate) => (candidate === node ? updated : candidate)) };
    }
    case PATCH_OP.addNode:
      if (pipeline.nodes.some((node) => node.id === op.node.id)) throw new Error(`node "${op.node.id}" already exists`);
      return { ...pipeline, nodes: [...pipeline.nodes, op.node] };
    case PATCH_OP.removeNode:
      requireNode(pipeline.nodes, op.nodeId);
      return {
        ...pipeline,
        nodes: pipeline.nodes.filter((node) => node.id !== op.nodeId),
        edges: pipeline.edges.filter(
          (edge) => parsePortRef(edge.from).nodeId !== op.nodeId && parsePortRef(edge.to).nodeId !== op.nodeId,
        ),
      };
    case PATCH_OP.addEdge:
      return { ...pipeline, edges: [...pipeline.edges, op.edge] };
    case PATCH_OP.removeEdge: {
      const edge = requireEdge(pipeline.edges, op);
      return { ...pipeline, edges: pipeline.edges.filter((candidate) => candidate !== edge) };
    }
    case PATCH_OP.insertOnEdge: {
      const edge = requireEdge(pipeline.edges, op);
      const withNode = applyOne(pipeline, { op: PATCH_OP.addNode, node: op.node });
      return {
        ...withNode,
        edges: [
          ...withNode.edges.filter((candidate) => candidate !== edge),
          { from: edge.from, to: `${op.node.id}.${op.inPort}` },
          { ...edge, from: `${op.node.id}.${op.outPort}` },
        ],
      };
    }
  }
}

/** The pipeline after the ops, one version later. Pure; throws on an op that cannot apply. */
export function applyOps(pipeline: PipelineSpec, ops: PatchOp[]) {
  const next = ops.reduce(applyOne, pipeline);
  return { ...next, version: pipeline.version + 1 };
}

/** Nodes a patch changes directly: configs set, nodes added, nodes whose incoming edges changed. */
export function touchedNodes(before: PipelineSpec, after: PipelineSpec) {
  const touched = new Set<string>();
  const old = new Map(before.nodes.map((node) => [node.id, node]));
  for (const node of after.nodes) {
    const previous = old.get(node.id);
    if (!previous || canonicalJson(previous) !== canonicalJson(node)) touched.add(node.id);
  }
  const beforeEdges = new Set(before.edges.map((edge) => canonicalJson(edge)));
  const afterEdges = new Set(after.edges.map((edge) => canonicalJson(edge)));
  for (const edge of after.edges) if (!beforeEdges.has(canonicalJson(edge))) touched.add(parsePortRef(edge.to).nodeId);
  for (const edge of before.edges) {
    const target = parsePortRef(edge.to).nodeId;
    if (!afterEdges.has(canonicalJson(edge)) && after.nodes.some((node) => node.id === target)) touched.add(target);
  }
  return touched;
}

/** What a patch invalidates: the nodes it touches and everything downstream of them. */
export function staleNodes(before: PipelineSpec, after: PipelineSpec) {
  return [...downstreamOf(after, touchedNodes(before, after))].sort();
}

function configPaths(before: unknown, after: unknown, prefix: string[]): string[][] {
  const bothObjects =
    before !== null &&
    after !== null &&
    typeof before === "object" &&
    typeof after === "object" &&
    !Array.isArray(before);
  if (!bothObjects) return canonicalJson(before) === canonicalJson(after) ? [] : [prefix];
  const keys = new Set([...Object.keys(before as object), ...Object.keys(after as object)]);
  return [...keys].sort().flatMap((key) => configPaths(valueAt(before, key), valueAt(after, key), [...prefix, key]));
}

export function diffPipelines(before: PipelineSpec, after: PipelineSpec): PatchDiff {
  const old = new Map(before.nodes.map((node) => [node.id, node]));
  const now = new Map(after.nodes.map((node) => [node.id, node]));
  const changedConfig = after.nodes.flatMap((node) => {
    const previous = old.get(node.id);
    if (!previous) return [];
    return configPaths(previous.config, node.config, []).map((path) => ({
      nodeId: node.id,
      path,
      before: path.length === 0 ? previous.config : valueAt(previous.config, path.join(".")),
      after: path.length === 0 ? node.config : valueAt(node.config, path.join(".")),
    }));
  });
  const beforeEdges = new Set(before.edges.map(edgeKey));
  const afterEdges = new Set(after.edges.map(edgeKey));
  return {
    addedNodes: [...now.keys()].filter((id) => !old.has(id)),
    removedNodes: [...old.keys()].filter((id) => !now.has(id)),
    changedConfig,
    addedEdges: [...afterEdges].filter((key) => !beforeEdges.has(key)),
    removedEdges: [...beforeEdges].filter((key) => !afterEdges.has(key)),
  };
}
