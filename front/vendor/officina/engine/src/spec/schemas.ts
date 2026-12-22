// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { z } from "zod";

// The pipeline spec: pipelines are data (versioned JSON), never code. schemaVersion is the format's
// version; `version` is the pipeline's own, bumped by every patch.

export const SCHEMA_VERSION = 1;

export const EDGE_KIND = { data: "data", feedback: "feedback" } as const;

const identifier = z.string().regex(/^[A-Za-z][\w-]*$/, "letters, digits, _ and -, starting with a letter");

/** A JSON Schema object. Ports are typed with it so the editor can refuse incompatible edges. */
export const jsonSchemaSchema = z.record(z.string(), z.unknown());

export const portSchema = z.object({
  name: identifier,
  schema: jsonSchemaSchema,
  required: z.boolean().optional(),
  description: z.string().optional(),
});

export const nodeSchema = z.object({
  id: identifier,
  kind: z.string().min(1),
  label: z.string(),
  config: z.record(z.string(), z.unknown()),
  ports: z.object({ in: z.array(portSchema), out: z.array(portSchema) }),
});

/** `nodeId.port` */
export const portRefSchema = z.string().regex(/^[A-Za-z][\w-]*\.[A-Za-z][\w-]*$/, "nodeId.port");

/** Declarative, so a pipeline stays data: the value at `path` (dotted, "" for the whole value) equals `equals`. */
export const conditionSchema = z.object({ path: z.string(), equals: z.unknown() });

export const edgeSchema = z.object({
  from: portRefSchema,
  to: portRefSchema,
  condition: conditionSchema.optional(),
  kind: z.enum([EDGE_KIND.data, EDGE_KIND.feedback]).optional(),
});

export const pipelineInputSchema = z.object({ schema: jsonSchemaSchema, description: z.string().optional() });

export const pipelineSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: identifier,
  version: z.number().int().nonnegative(),
  name: z.string().min(1),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  inputs: z.record(z.string(), pipelineInputSchema),
  metadata: z.record(z.string(), z.unknown()),
});
