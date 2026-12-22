// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { EVENT } from "@engine/events/constants";

import type { RunEvent } from "@engine/events/interfaces/eventTypes";
import type { GateMetric } from "@engine/events/interfaces/metricsTypes";

// Per gate node, from the log alone: how many verdicts, how many passed, the attempt of the first
// pass, and the time its executions took (start to verdict). The trace view's gate column.
export function gateMetrics(events: readonly RunEvent[]): GateMetric[] {
  const metrics = new Map<string, GateMetric>();
  const started = new Map<string, number>();
  for (const event of events) {
    if (event.type === EVENT.nodeStarted) started.set(event.nodeId, event.at);
    if (event.type !== EVENT.gateVerdict) continue;
    const metric = metrics.get(event.nodeId) ?? {
      nodeId: event.nodeId,
      verdicts: 0,
      passes: 0,
      passRate: 0,
      attemptsToPass: undefined,
      timeMs: 0,
    };
    metric.verdicts += 1;
    if (event.verdict.pass) {
      metric.passes += 1;
      metric.attemptsToPass ??= event.attempt;
    }
    metric.passRate = metric.passes / metric.verdicts;
    metric.timeMs += event.at - (started.get(event.nodeId) ?? event.at);
    metrics.set(event.nodeId, metric);
  }
  return [...metrics.values()];
}
