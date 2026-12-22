// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type {
  conditionSchema,
  EDGE_KIND,
  edgeSchema,
  jsonSchemaSchema,
  nodeSchema,
  pipelineInputSchema,
  pipelineSchema,
  portSchema,
} from "@engine/spec/schemas";
import type { z } from "zod";

export type JsonSchema = z.infer<typeof jsonSchemaSchema>;
export type PortSpec = z.infer<typeof portSchema>;
export type NodeSpec = z.infer<typeof nodeSchema>;
export type Condition = z.infer<typeof conditionSchema>;
export type EdgeSpec = z.infer<typeof edgeSchema>;
export type EdgeKind = (typeof EDGE_KIND)[keyof typeof EDGE_KIND];
export type PipelineInput = z.infer<typeof pipelineInputSchema>;
export type PipelineSpec = z.infer<typeof pipelineSchema>;

export interface PortRef {
  nodeId: string;
  port: string;
}

export interface Compatibility {
  ok: boolean;
  reason?: string;
}

export type ValidationResult = { ok: true; pipeline: PipelineSpec } | { ok: false; issues: string[] };
