// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { NODE_STATUS } from "@engine/events/constants";
import { READINESS } from "@engine/runtime/constants";
import { conditionHolds } from "@engine/spec/condition";
import { isFeedback, parsePortRef } from "@engine/spec/graph";

import type { ArtifactRef } from "@engine/events/interfaces/eventTypes";
import type { Readiness, ReadinessQuery } from "@engine/runtime/interfaces/runtimeTypes";

const DONE = new Set<string>([NODE_STATUS.succeeded, NODE_STATUS.cached]);
const SETTLED_EMPTY = new Set<string>([NODE_STATUS.failed, NODE_STATUS.skipped]);

// For each input port: an edge is taken when its source finished, produced on that port, and its
// condition holds; it is still pending while the source can yet run. A port is fed by its first taken
// edge. A required port whose every edge is settled and untaken can never be fed: the node is
// skipped. Feedback edges are never pending: before the first retry there is simply no feedback.
export function readiness(query: ReadinessQuery): Readiness {
  const { pipeline, state, nodeId, valueOfArtifact } = query;
  const spec = pipeline.nodes.find((node) => node.id === nodeId);
  if (!spec) return { state: READINESS.wait };
  const inputs: Record<string, ArtifactRef> = {};
  for (const port of spec.ports.in) {
    const target = `${nodeId}.${port.name}`;
    let taken: ArtifactRef | undefined;
    let pending = false;
    for (const edge of pipeline.edges.filter((candidate) => candidate.to === target)) {
      const from = parsePortRef(edge.from);
      const source = state.nodes[from.nodeId];
      if (!source) continue;
      if (isFeedback(edge)) {
        taken ??= source.feedback;
        continue;
      }
      if (DONE.has(source.status)) {
        const ref = source.outputs[from.port];
        if (ref && conditionHolds(edge.condition, valueOfArtifact(ref.id))) taken ??= ref;
      } else if (!SETTLED_EMPTY.has(source.status)) {
        pending = true;
      }
    }
    if (taken) inputs[port.name] = taken;
    else if (pending) return { state: READINESS.wait };
    else if (port.required !== false) return { state: READINESS.skip };
  }
  return { state: READINESS.ready, inputs };
}
