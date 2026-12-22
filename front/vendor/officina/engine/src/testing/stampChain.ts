// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { createDefaultRegistry } from "@engine/kinds/builtin/defaultRegistry";
import { ARTIFACT_TYPE } from "@engine/kinds/constants";
import { Engine } from "@engine/runtime/Engine";
import { SCHEMA_VERSION } from "@engine/spec/schemas";
import { MemoryRunStore } from "@engine/store/MemoryRunStore";
import { forgeGateway } from "@engine/testing/forge";
import { z } from "zod";

import type { NodeSpec, PipelineSpec } from "@engine/spec/interfaces/specTypes";
import type { StampOptions } from "@engine/testing/interfaces/testingTypes";

export const STAMP_KIND = "stamp";

/** The toy chain a → b → c: each node appends its mark to what it receives. */
export const STAMP_NODE = { a: "a", b: "b", c: "c" } as const;

/** The rule-set version every stamp node's config carries. */
export const STAMP_VERSION = "stamp-rules v1";

const configSchema = z.object({ mark: z.string(), version: z.string() });

function stampNode(id: string, first: boolean): NodeSpec {
  return {
    id,
    kind: STAMP_KIND,
    label: id,
    config: { mark: id, version: STAMP_VERSION },
    ports: { in: first ? [] : [{ name: "in", schema: {} }], out: [{ name: "out", schema: {} }] },
  };
}

export function stampPipeline(): PipelineSpec {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "stamps",
    version: 0,
    name: "Stamps",
    inputs: {},
    metadata: {},
    nodes: [stampNode(STAMP_NODE.a, true), stampNode(STAMP_NODE.b, false), stampNode(STAMP_NODE.c, false)],
    edges: [
      { from: `${STAMP_NODE.a}.out`, to: `${STAMP_NODE.b}.in` },
      { from: `${STAMP_NODE.b}.out`, to: `${STAMP_NODE.c}.in` },
    ],
  };
}

function aborted(signal: AbortSignal) {
  return new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }));
}

/**
 * An engine that knows the cacheable `stamp` kind, which declares its config's version; `executed` lists
 * every real execution. The node `hold` names, if any, waits for `release()` (or its run's cancel).
 */
export function stampEngine(options: StampOptions = {}) {
  const { hold, store } = options;
  const executed: string[] = [];
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let id = 0;
  const registry = createDefaultRegistry().register({
    kind: STAMP_KIND,
    description: "appends its mark",
    configSchema,
    defaultPorts: () => ({ in: [{ name: "in", schema: {} }], out: [{ name: "out", schema: {} }] }),
    cacheable: true,
    async execute({ nodeId, config, inputs, signal }) {
      executed.push(nodeId);
      if (nodeId === hold) await Promise.race([held, aborted(signal)]);
      const value = `${typeof inputs.in === "string" ? inputs.in : ""}${config.mark}`;
      return { outputs: { out: { type: ARTIFACT_TYPE.text, value } } };
    },
    summarize: () => "stamped",
    configVersion: (config) => config.version,
  });
  const engine = new Engine({
    registry,
    gateway: forgeGateway({ fixOnAttempt: 1 }),
    store: store ?? new MemoryRunStore(),
    ids: { next: () => `stamp-${++id}` },
  });
  return { engine, executed, release };
}
