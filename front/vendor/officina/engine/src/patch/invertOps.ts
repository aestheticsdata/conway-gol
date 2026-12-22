// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { applyOps } from "@engine/patch/applyOps";
import { PATCH_OP } from "@engine/patch/constants";
import { valueAt } from "@engine/spec/condition";
import { parsePortRef } from "@engine/spec/graph";

import type { PatchOp } from "@engine/patch/interfaces/patchTypes";
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";

/**
 * The ops that undo `ops` on `before`: undo/redo in the editor is just another patch, so it goes through
 * validation, staleness and the log like any edit. Computed op by op against the pipeline as it was.
 */
export function invertOps(before: PipelineSpec, ops: PatchOp[]): PatchOp[] {
  const inverse: PatchOp[] = [];
  let current = before;
  for (const op of ops) {
    inverse.unshift(...invertOne(current, op));
    current = { ...applyOps(current, [op]), version: current.version };
  }
  return inverse;
}

function invertOne(pipeline: PipelineSpec, op: PatchOp): PatchOp[] {
  switch (op.op) {
    case PATCH_OP.setConfig: {
      const node = pipeline.nodes.find((candidate) => candidate.id === op.nodeId);
      return [
        { op: PATCH_OP.setConfig, nodeId: op.nodeId, path: op.path, value: valueAt(node?.config, op.path.join(".")) },
      ];
    }
    case PATCH_OP.addNode:
      return [{ op: PATCH_OP.removeNode, nodeId: op.node.id }];
    case PATCH_OP.removeNode: {
      const node = pipeline.nodes.find((candidate) => candidate.id === op.nodeId);
      const edges = pipeline.edges.filter(
        (edge) => parsePortRef(edge.from).nodeId === op.nodeId || parsePortRef(edge.to).nodeId === op.nodeId,
      );
      return node
        ? [{ op: PATCH_OP.addNode, node }, ...edges.map((edge) => ({ op: PATCH_OP.addEdge, edge }) as PatchOp)]
        : [];
    }
    case PATCH_OP.addEdge:
      return [{ op: PATCH_OP.removeEdge, from: op.edge.from, to: op.edge.to }];
    case PATCH_OP.removeEdge: {
      const edge = pipeline.edges.find((candidate) => candidate.from === op.from && candidate.to === op.to);
      return edge ? [{ op: PATCH_OP.addEdge, edge }] : [];
    }
    case PATCH_OP.insertOnEdge: {
      const edge = pipeline.edges.find((candidate) => candidate.from === op.from && candidate.to === op.to);
      return [
        { op: PATCH_OP.removeNode, nodeId: op.node.id },
        ...(edge ? [{ op: PATCH_OP.addEdge, edge } as PatchOp] : []),
      ];
    }
  }
}
