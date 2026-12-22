// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// Can a value valid against `source` flow into a port expecting `target`? Our own checker over the
// JSON Schema subset ports use (type and unions, properties/required, items, enum, const, anyOf); it
// says why when the answer is no, so the editor can explain a refused edge. Anything outside the
// subset is accepted rather than guessed at.

import type { Compatibility, JsonSchema } from "@engine/spec/interfaces/specTypes";

const OK: Compatibility = { ok: true };

function no(reason: string): Compatibility {
  return { ok: false, reason };
}

function typesOf(schema: JsonSchema) {
  const type = schema.type;
  if (typeof type === "string") return [type];
  if (Array.isArray(type)) return type.filter((entry): entry is string => typeof entry === "string");
  return undefined;
}

function branches(schema: JsonSchema) {
  return Array.isArray(schema.anyOf) ? (schema.anyOf as JsonSchema[]) : undefined;
}

function literals(schema: JsonSchema) {
  if ("const" in schema) return [schema.const];
  return Array.isArray(schema.enum) ? schema.enum : undefined;
}

function typeAccepts(accepted: string[], type: string) {
  return accepted.includes(type) || (type === "integer" && accepted.includes("number"));
}

function describe(types: string[]) {
  return types.map((type) => `"${type}"`).join(" | ");
}

export function isPortCompatible(source: JsonSchema, target: JsonSchema): Compatibility {
  const sourceBranches = branches(source);
  if (sourceBranches) {
    for (const branch of sourceBranches) {
      const verdict = isPortCompatible(branch, target);
      if (!verdict.ok) return verdict;
    }
    return OK;
  }
  const targetBranches = branches(target);
  if (targetBranches) {
    const verdicts = targetBranches.map((branch) => isPortCompatible(source, branch));
    return verdicts.find((verdict) => verdict.ok) ?? verdicts[0] ?? OK;
  }

  const targetLiterals = literals(target);
  if (targetLiterals) {
    const sourceLiterals = literals(source);
    const allowed = new Set(targetLiterals.map((value) => JSON.stringify(value)));
    if (!sourceLiterals) return no(`the port only accepts ${[...allowed].join(", ")}`);
    const outside = sourceLiterals.find((value) => !allowed.has(JSON.stringify(value)));
    if (outside !== undefined) return no(`${JSON.stringify(outside)} is not one of ${[...allowed].join(", ")}`);
  }

  const targetTypes = typesOf(target);
  const sourceTypes = typesOf(source);
  if (targetTypes) {
    if (!sourceTypes) return no(`the port expects ${describe(targetTypes)} and the source is untyped`);
    const refused = sourceTypes.find((type) => !typeAccepts(targetTypes, type));
    if (refused) return no(`"${refused}" is not accepted by a port expecting ${describe(targetTypes)}`);
  }

  const kinds = targetTypes ?? sourceTypes ?? [];
  if (kinds.includes("object")) {
    const verdict = objectCompatible(source, target);
    if (!verdict.ok) return verdict;
  }
  if (kinds.includes("array") && target.items && typeof target.items === "object") {
    const items = (source.items ?? {}) as JsonSchema;
    const verdict = isPortCompatible(items, target.items as JsonSchema);
    if (!verdict.ok) return no(`items: ${verdict.reason}`);
  }
  return OK;
}

function objectCompatible(source: JsonSchema, target: JsonSchema): Compatibility {
  const required = Array.isArray(target.required) ? (target.required as string[]) : [];
  const sourceRequired = new Set(Array.isArray(source.required) ? (source.required as string[]) : []);
  const missing = required.find((key) => !sourceRequired.has(key));
  if (missing) return no(`missing required property "${missing}"`);
  const targetProperties = (target.properties ?? {}) as Record<string, JsonSchema>;
  const sourceProperties = (source.properties ?? {}) as Record<string, JsonSchema>;
  for (const [key, schema] of Object.entries(targetProperties)) {
    const sourceSchema = sourceProperties[key];
    if (!sourceSchema) continue;
    const verdict = isPortCompatible(sourceSchema, schema);
    if (!verdict.ok) return no(`property "${key}": ${verdict.reason}`);
  }
  return OK;
}
