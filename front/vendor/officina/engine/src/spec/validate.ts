// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { BUILTIN_KIND } from "@engine/kinds/constants";
import { isFeedback, parsePortRef, topologicalOrder } from "@engine/spec/graph";
import { isPortCompatible } from "@engine/spec/portCompat";
import { pipelineSchema } from "@engine/spec/schemas";

import type { NodeKindRegistry } from "@engine/kinds/registry";
import type { NodeSpec, PipelineSpec, ValidationResult } from "@engine/spec/interfaces/specTypes";

// A pipeline is accepted only whole: shape (zod), ids, edges that land on real ports of compatible
// types, data edges without a cycle, feedback edges only out of a loop, and — given a registry —
// known kinds with valid config. A patch that would break any of this is refused before it applies.
export function validatePipeline(input: unknown, registry?: NodeKindRegistry): ValidationResult {
  const parsed = pipelineSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => `${issue.path.join(".") || "pipeline"}: ${issue.message}`),
    };
  }
  const pipeline = parsed.data;
  const issues = [...nodeIssues(pipeline, registry), ...edgeIssues(pipeline)];
  if (issues.length === 0 && !topologicalOrder(pipeline)) {
    issues.push("data edges form a cycle: loop back only through a loop node's feedback edge");
  }
  return issues.length > 0 ? { ok: false, issues } : { ok: true, pipeline };
}

function nodeIssues(pipeline: PipelineSpec, registry: NodeKindRegistry | undefined) {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const node of pipeline.nodes) {
    if (seen.has(node.id)) issues.push(`node "${node.id}" is declared twice`);
    seen.add(node.id);
    if (!registry) continue;
    if (!registry.has(node.kind)) {
      issues.push(`node "${node.id}": unknown kind "${node.kind}"`);
      continue;
    }
    const config = registry.get(node.kind).configSchema.safeParse(node.config);
    if (!config.success) {
      for (const issue of config.error.issues)
        issues.push(`node "${node.id}" config.${issue.path.join(".")}: ${issue.message}`);
    }
  }
  return issues;
}

function findPort(node: NodeSpec | undefined, direction: "in" | "out", name: string) {
  return node?.ports[direction].find((port) => port.name === name);
}

function edgeIssues(pipeline: PipelineSpec) {
  const issues: string[] = [];
  const nodes = new Map(pipeline.nodes.map((node) => [node.id, node]));
  for (const edge of pipeline.edges) {
    const from = parsePortRef(edge.from);
    const to = parsePortRef(edge.to);
    const source = nodes.get(from.nodeId);
    const target = nodes.get(to.nodeId);
    const out = findPort(source, "out", from.port);
    const into = findPort(target, "in", to.port);
    if (!source) issues.push(`edge ${edge.from} → ${edge.to}: no node "${from.nodeId}"`);
    else if (!out) issues.push(`edge ${edge.from} → ${edge.to}: "${from.nodeId}" has no output port "${from.port}"`);
    if (!target) issues.push(`edge ${edge.from} → ${edge.to}: no node "${to.nodeId}"`);
    else if (!into) issues.push(`edge ${edge.from} → ${edge.to}: "${to.nodeId}" has no input port "${to.port}"`);
    if (out && into) {
      const compatible = isPortCompatible(out.schema, into.schema);
      if (!compatible.ok) issues.push(`edge ${edge.from} → ${edge.to}: ${compatible.reason}`);
    }
    if (isFeedback(edge) && source && source.kind !== BUILTIN_KIND.loop) {
      issues.push(`edge ${edge.from} → ${edge.to}: only a loop node may send a feedback edge`);
    }
  }
  return issues;
}
