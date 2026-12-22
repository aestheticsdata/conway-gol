// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { EVENT, NODE_STATUS, RUN_STATUS } from "@engine/events/constants";
import { applyOps } from "@engine/patch/applyOps";

import type { ConfigPatched, NodeRunState, RunEvent, RunStarted, RunState } from "@engine/events/interfaces/eventTypes";

// State is a pure function of the log: `reduce` never mutates its arguments and never reads anything
// but them, so replaying any prefix of a log gives the state the run had at that event (the scrubber),
// and a fork is just a copied prefix.

function freshNode(): NodeRunState {
  return {
    status: NODE_STATUS.queued,
    attempt: 0,
    cacheHit: false,
    outputs: {},
    previousOutputs: {},
    tokens: 0,
    stream: "",
    invalidated: false,
    flags: [],
    iterations: 0,
  };
}

const ACTIVE = new Set<string>([NODE_STATUS.running, NODE_STATUS.waitingHuman]);
const FINISHED = new Set<string>([RUN_STATUS.succeeded, RUN_STATUS.failed, RUN_STATUS.cancelled]);

function withNode(state: RunState, nodeId: string, update: (node: NodeRunState) => NodeRunState): RunState {
  const node = state.nodes[nodeId];
  if (!node) return state;
  return { ...state, nodes: { ...state.nodes, [nodeId]: update(node) } };
}

/** Back to queued, keeping what it produced last for the diff. */
function requeue(node: NodeRunState): NodeRunState {
  const hasOutputs = Object.keys(node.outputs).length > 0;
  return {
    ...node,
    status: NODE_STATUS.queued,
    outputs: {},
    previousOutputs: hasOutputs ? node.outputs : node.previousOutputs,
    cacheHit: false,
    invalidated: false,
  };
}

function start(event: RunStarted): RunState {
  return {
    runId: event.runId,
    status: RUN_STATUS.running,
    versions: { [event.pipeline.version]: event.pipeline },
    currentVersion: event.pipeline.version,
    inputs: event.inputs,
    nodes: Object.fromEntries(event.pipeline.nodes.map((node) => [node.id, freshNode()])),
    eventCount: 0,
    startedAt: event.at,
  };
}

function apply(state: RunState, event: RunEvent): RunState {
  switch (event.type) {
    case EVENT.runStarted:
      return start(event);
    case EVENT.nodeStarted:
      return withNode(state, event.nodeId, (node) => ({
        ...node,
        status: NODE_STATUS.running,
        attempt: event.attempt,
        cacheKey: event.cacheKey,
        tokens: 0,
        stream: "",
        startedAt: event.at,
        flags: [],
        error: undefined,
        verdict: undefined,
        progress: undefined,
        human: undefined,
        resolution: undefined,
      }));
    case EVENT.tokenStreamed:
      return withNode(state, event.nodeId, (node) => ({
        ...node,
        tokens: node.tokens + 1,
        stream: node.stream + event.text,
      }));
    case EVENT.nodeSucceeded:
      return withNode(state, event.nodeId, (node) =>
        event.superseded || node.invalidated
          ? {
              ...node,
              status: NODE_STATUS.stale,
              invalidated: false,
              previousOutputs: event.outputs,
              finishedAt: event.at,
            }
          : {
              ...node,
              status: event.cacheHit ? NODE_STATUS.cached : NODE_STATUS.succeeded,
              outputs: event.outputs,
              cacheHit: event.cacheHit,
              version: event.version,
              flags: event.flags ?? [],
              finishedAt: event.at,
            },
      );
    case EVENT.nodeFailed:
      return withNode(state, event.nodeId, (node) =>
        node.invalidated
          ? { ...node, status: NODE_STATUS.stale, invalidated: false, finishedAt: event.at }
          : { ...node, status: NODE_STATUS.failed, error: event.error, finishedAt: event.at },
      );
    case EVENT.modelCalled:
      return state;
    case EVENT.nodeProgressed:
      return withNode(state, event.nodeId, (node) => ({ ...node, progress: event.progress }));
    case EVENT.nodeSkipped:
      return withNode(state, event.nodeId, (node) => ({ ...node, status: NODE_STATUS.skipped }));
    case EVENT.gateVerdict:
      return withNode(state, event.nodeId, (node) => ({ ...node, verdict: event.verdict }));
    case EVENT.humanRequested:
      return withNode(state, event.nodeId, (node) => ({
        ...node,
        status: NODE_STATUS.waitingHuman,
        human: event.payload,
      }));
    case EVENT.humanResolved:
      return withNode(state, event.nodeId, (node) => ({
        ...node,
        status: NODE_STATUS.running,
        resolution: event.resolution,
      }));
    case EVENT.loopIterated: {
      const reset = event.reset.reduce((current, id) => withNode(current, id, requeue), state);
      return withNode(reset, event.nodeId, (node) => ({
        ...node,
        iterations: event.iteration,
        feedback: event.feedback,
      }));
    }
    case EVENT.configPatched:
      return patched(state, event);
    case EVENT.runPaused:
      return { ...state, status: RUN_STATUS.paused };
    case EVENT.runResumed:
      return { ...state, status: RUN_STATUS.running };
    case EVENT.runForked:
      return {
        ...state,
        parentRunId: event.parentRunId,
        forkedAt: event.atEventIndex,
        status: RUN_STATUS.running,
        finishedAt: undefined,
        nodes: Object.fromEntries(
          Object.entries(state.nodes).map(([id, node]) => [id, ACTIVE.has(node.status) ? requeue(node) : node]),
        ),
      };
    case EVENT.runFinished:
      return { ...state, status: event.status, finishedAt: event.at };
  }
}

function patched(state: RunState, event: ConfigPatched): RunState {
  const before = state.versions[event.fromVersion];
  if (!before) return state;
  const after = applyOps(before, event.ops);
  const stale = new Set(event.stale);
  const nodes: Record<string, NodeRunState> = {};
  for (const spec of after.nodes) {
    const node = state.nodes[spec.id] ?? freshNode();
    if (!stale.has(spec.id)) nodes[spec.id] = node;
    else if (ACTIVE.has(node.status)) nodes[spec.id] = { ...node, invalidated: true };
    else nodes[spec.id] = { ...requeue(node), status: NODE_STATUS.stale };
  }
  const reopened = FINISHED.has(state.status) && stale.size > 0;
  return {
    ...state,
    versions: { ...state.versions, [after.version]: after },
    currentVersion: after.version,
    nodes,
    ...(reopened ? { status: RUN_STATUS.running, finishedAt: undefined } : {}),
  };
}

export function reduce(state: RunState | undefined, event: RunEvent): RunState {
  if (!state && event.type !== EVENT.runStarted) throw new Error(`a run log must start with ${EVENT.runStarted}`);
  const next = apply(state as RunState, event);
  return { ...next, eventCount: next.eventCount + 1 };
}

/** The run's state after the first `upTo` events (all of them by default): what the scrubber shows. */
export function replayLog(events: readonly RunEvent[], upTo = events.length) {
  let state: RunState | undefined;
  for (const event of events.slice(0, upTo)) state = reduce(state, event);
  if (!state) throw new Error("an empty log has no state");
  return state;
}

export function isFinished(state: RunState) {
  return FINISHED.has(state.status);
}
