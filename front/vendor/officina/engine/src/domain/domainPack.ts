// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { validatePipeline } from "@engine/spec/validate";

import type { DomainPack, PackValidation } from "@engine/domain/interfaces/domainTypes";
import type { NodeKindRegistry } from "@engine/kinds/registry";

/** Adds the pack's kinds next to what the registry has (the built-ins); returns the registry. */
export function registerDomainPack(registry: NodeKindRegistry, pack: DomainPack) {
  for (const kind of pack.nodeKinds) registry.register(kind);
  return registry;
}

/**
 * Everything a pack can get wrong, checked against a registry that already holds its kinds: kinds
 * missing or clashing, pipelines the engine would refuse, rule sets their gate would refuse, demos for
 * unknown pipelines, a first demo that does not exist.
 */
export function validateDomainPack(pack: DomainPack, registry: NodeKindRegistry): PackValidation {
  const issues: string[] = [];
  const names = pack.nodeKinds.map((kind) => kind.kind);
  for (const name of new Set(names.filter((name, index) => names.indexOf(name) !== index)))
    issues.push(`node kind "${name}" is declared twice`);
  for (const name of names) if (!registry.has(name)) issues.push(`node kind "${name}" is not registered`);
  const pipelineIds = new Set(pack.pipelines.map((pipeline) => pipeline.id));
  for (const pipeline of pack.pipelines) {
    const result = validatePipeline(pipeline, registry);
    if (!result.ok) issues.push(...result.issues.map((issue) => `pipeline "${pipeline.id}": ${issue}`));
  }
  for (const [name, set] of Object.entries(pack.ruleSets)) {
    if (!registry.has(set.gateKind)) {
      issues.push(`rule set "${name}": no gate kind "${set.gateKind}"`);
      continue;
    }
    const parsed = registry.get(set.gateKind).configSchema.safeParse(set.config);
    if (!parsed.success) issues.push(`rule set "${name}": ${parsed.error.issues[0]?.message ?? "refused"}`);
  }
  const types = pack.artifactTypes.map((artifact) => artifact.type);
  for (const type of new Set(types.filter((type, index) => types.indexOf(type) !== index)))
    issues.push(`artifact type "${type}" is declared twice`);
  const demoIds = new Set(pack.fixtures.demos.map((demo) => demo.id));
  for (const demo of pack.fixtures.demos)
    if (!pipelineIds.has(demo.pipelineId)) issues.push(`demo "${demo.id}": no pipeline "${demo.pipelineId}"`);
  if (pack.fixtures.demos.length > 0 && !demoIds.has(pack.fixtures.first))
    issues.push(`the first demo "${pack.fixtures.first}" is not one of the pack's demos`);
  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}
