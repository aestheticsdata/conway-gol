// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { createDefaultRegistry } from "@engine/kinds/builtin/defaultRegistry";
import { Engine } from "@engine/runtime/Engine";
import { SCHEMA_VERSION } from "@engine/spec/schemas";
import { MemoryRunStore } from "@engine/store/MemoryRunStore";
import { forgeGateway } from "@engine/testing/forge";
import { z } from "zod";

import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";

/** The events of a run whose one node emits `emits` progress reports, 10 ms of virtual clock apart. */
export function progressRunLog(emits: number) {
  let now = 1_000;
  const registry = createDefaultRegistry().register({
    kind: "counter",
    description: "emits progress",
    configSchema: z.object({}),
    defaultPorts: () => ({ in: [], out: [{ name: "value", schema: {} }] }),
    cacheable: false,
    async execute(context) {
      for (let done = 1; done <= emits; done++) {
        now += 10;
        context.emitProgress({ done, total: emits, unit: "reads" });
      }
      return { outputs: { value: { type: "json", value: emits } } };
    },
    summarize: () => "counted",
  });
  const engine = new Engine({
    registry,
    gateway: forgeGateway({ fixOnAttempt: 1 }),
    store: new MemoryRunStore(),
    clock: { now: () => now },
  });
  const pipeline: PipelineSpec = {
    schemaVersion: SCHEMA_VERSION,
    id: "count",
    version: 0,
    name: "Count",
    inputs: {},
    metadata: {},
    edges: [],
    nodes: [
      {
        id: "count",
        kind: "counter",
        label: "Count",
        config: {},
        ports: { in: [], out: [{ name: "value", schema: {} }] },
      },
    ],
  };
  const runId = engine.startRun({ pipeline, inputs: {} });
  return engine.whenFinished(runId).then(() => engine.getEvents(runId));
}
