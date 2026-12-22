// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { EDGE_KIND } from "@engine/spec/schemas";

import type { EdgeSpec, PipelineSpec, PortRef } from "@engine/spec/interfaces/specTypes";

export function parsePortRef(ref: string): PortRef {
  const dot = ref.indexOf(".");
  return { nodeId: ref.slice(0, dot), port: ref.slice(dot + 1) };
}

export function isFeedback(edge: EdgeSpec) {
  return edge.kind === EDGE_KIND.feedback;
}

export function incomingEdges(pipeline: PipelineSpec, nodeId: string) {
  return pipeline.edges.filter((edge) => parsePortRef(edge.to).nodeId === nodeId);
}

function dataSuccessors(pipeline: PipelineSpec) {
  const next = new Map<string, Set<string>>(pipeline.nodes.map((node) => [node.id, new Set()]));
  for (const edge of pipeline.edges) {
    if (isFeedback(edge)) continue;
    next.get(parsePortRef(edge.from).nodeId)?.add(parsePortRef(edge.to).nodeId);
  }
  return next;
}

function reach(start: Iterable<string>, step: Map<string, Set<string>>) {
  const seen = new Set<string>();
  const queue = [...start];
  while (queue.length > 0) {
    const id = queue.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of step.get(id) ?? []) queue.push(next);
  }
  return seen;
}

/** The given nodes and everything reachable from them along data edges. */
export function downstreamOf(pipeline: PipelineSpec, ids: Iterable<string>) {
  return reach(ids, dataSuccessors(pipeline));
}

/** The given nodes and everything they depend on along data edges. */
export function upstreamOf(pipeline: PipelineSpec, ids: Iterable<string>) {
  const previous = new Map<string, Set<string>>(pipeline.nodes.map((node) => [node.id, new Set()]));
  for (const [from, targets] of dataSuccessors(pipeline)) {
    for (const to of targets) previous.get(to)?.add(from);
  }
  return reach(ids, previous);
}

/** Every node on some data path from `from` to `to`, both included (empty when there is none). */
export function nodesBetween(pipeline: PipelineSpec, from: string, to: string) {
  const down = downstreamOf(pipeline, [from]);
  if (!down.has(to)) return new Set<string>();
  const up = upstreamOf(pipeline, [to]);
  return new Set([...down].filter((id) => up.has(id)));
}

/** Kahn's order over data edges; `undefined` when they contain a cycle. */
export function topologicalOrder(pipeline: PipelineSpec) {
  const next = dataSuccessors(pipeline);
  const indegree = new Map(pipeline.nodes.map((node) => [node.id, 0]));
  for (const targets of next.values()) for (const to of targets) indegree.set(to, (indegree.get(to) ?? 0) + 1);
  const ready = pipeline.nodes.map((node) => node.id).filter((id) => indegree.get(id) === 0);
  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift() as string;
    order.push(id);
    for (const to of next.get(id) ?? []) {
      indegree.set(to, (indegree.get(to) ?? 0) - 1);
      if (indegree.get(to) === 0) ready.push(to);
    }
  }
  return order.length === pipeline.nodes.length ? order : undefined;
}
