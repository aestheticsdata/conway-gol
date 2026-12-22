// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";

/**
 * A pack's pipelines name model roles (`intel-writer`, `airside-decoder`); this puts the models behind them in place, wherever a
 * node's config (or a nested sample's) says `model`. Unknown roles stay as they are.
 */
export function withModels(pipeline: PipelineSpec, roles: Record<string, string>): PipelineSpec {
  const swap = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(swap);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        key === "model" && typeof item === "string" ? (roles[item] ?? item) : swap(item),
      ]),
    );
  };
  return {
    ...pipeline,
    nodes: pipeline.nodes.map((node) => ({ ...node, config: swap(node.config) as typeof node.config })),
  };
}
