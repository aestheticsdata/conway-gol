// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { EVENT } from "@officina/engine";

import type { Artifact, RunExport } from "@officina/engine";
import type { OpenCall, RecordedCall } from "@providers/replay/interfaces/replayTypes";

/** One item's chats of a recorded execution, in order, as a call with no outputs; none when it has none. */
export function itemOf(call: RecordedCall, replayKey: string): RecordedCall | undefined {
  const chats = call.chats.filter((chat) => chat.replayKey === replayKey);
  return chats.length > 0 ? { ...call, chats, outputs: {} } : undefined;
}

// Turns exported runs into a lookup of model calls: by the engine's cache key (exact replay) and by node
// (the nearest recording, for a key nobody recorded). Built from the log alone: NodeStarted gives the
// key, TokenStreamed the tokens and their times, ModelCalled the end of each chat call (a consensus gate
// makes several, a fanout one per item, keyed by its replayKey), NodeSucceeded the answer. Cache hits are
// skipped: they replayed someone else's call.
export class RecordingIndex {
  private readonly byKey = new Map<string, RecordedCall>();
  private readonly byNode = new Map<string, RecordedCall>();
  /** Per node, per replay key: the chats recorded for that item, in order, with no outputs of their own. */
  private readonly items = new Map<string, Map<string, RecordedCall>>();

  constructor(recordings: RunExport[]) {
    for (const recording of recordings) this.add(recording);
  }

  public get size() {
    return this.byKey.size;
  }

  public exact(cacheKey: string) {
    return this.byKey.get(cacheKey);
  }

  /** The latest recorded call of that node, across every recording. */
  public nearest(nodeId: string) {
    return this.byNode.get(nodeId);
  }

  /**
   * The chats recorded for one item of a node (a fanout's candidate), latest recording first served; as a
   * call with no outputs, since the node's outputs answer for every item at once.
   */
  public byItem(nodeId: string, replayKey: string) {
    return this.items.get(nodeId)?.get(replayKey);
  }

  private indexItems(call: RecordedCall) {
    const items = new Map<string, RecordedCall>();
    for (const chat of call.chats) {
      if (chat.replayKey === undefined) continue;
      const item = items.get(chat.replayKey) ?? { ...call, chats: [], outputs: {} };
      item.chats.push(chat);
      items.set(chat.replayKey, item);
    }
    if (items.size === 0) return;
    const node = this.items.get(call.nodeId) ?? new Map<string, RecordedCall>();
    for (const [replayKey, item] of items) node.set(replayKey, item);
    this.items.set(call.nodeId, node);
  }

  private add(recording: RunExport) {
    const artifacts = new Map<string, Artifact>(recording.artifacts.map((artifact) => [artifact.id, artifact]));
    const open = new Map<string, OpenCall>();
    for (const event of recording.events) {
      if (event.type === EVENT.nodeStarted && event.cacheKey) {
        open.set(event.nodeId, {
          call: { runId: event.runId, nodeId: event.nodeId, cacheKey: event.cacheKey, chats: [], outputs: {} },
          chat: { tokens: [] },
          last: event.at,
        });
      } else if (event.type === EVENT.tokenStreamed) {
        const current = open.get(event.nodeId);
        if (!current) continue;
        current.chat.tokens.push({ text: event.text, delayMs: Math.max(0, event.at - current.last) });
        current.last = event.at;
      } else if (event.type === EVENT.modelCalled) {
        const current = open.get(event.nodeId);
        if (!current) continue;
        // A finished call: the next tokens of this execution belong to its next call. An answer the
        // engine asked again (incomplete JSON) is left out: the step never saw it, and a replay must hand
        // each of the step's calls the answer it used.
        if (!event.retried) {
          const replayKey = event.replayKey !== undefined ? { replayKey: event.replayKey } : {};
          current.call.chats.push({ ...current.chat, promptTokens: event.promptTokens, ...replayKey });
        }
        current.chat = { tokens: [] };
      } else if (event.type === EVENT.nodeSucceeded) {
        const current = open.get(event.nodeId);
        open.delete(event.nodeId);
        if (!current || event.cacheHit) continue;
        // Recordings made before ModelCalled existed: all the tokens are one call.
        if (current.chat.tokens.length > 0 || current.call.chats.length === 0) current.call.chats.push(current.chat);
        for (const [port, ref] of Object.entries(event.outputs)) {
          const artifact = artifacts.get(ref.id);
          if (artifact) current.call.outputs[port] = artifact;
        }
        this.byKey.set(current.call.cacheKey, current.call);
        this.byNode.set(current.call.nodeId, current.call);
        this.indexItems(current.call);
      }
    }
  }
}
