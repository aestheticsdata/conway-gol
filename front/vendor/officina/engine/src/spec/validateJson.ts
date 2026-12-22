// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { canonicalJson } from "@engine/cache/canonical";

import type { JsonSchema } from "@engine/spec/interfaces/specTypes";

// Our own JSON Schema validation over the subset gates use: type, required, properties,
// additionalProperties false, items, enum, const, min/max length, value and items, pattern, anyOf. It returns
// every violation with its path (`$.steps[2]`), because each one is a reason the coder reads.

function typeOf(value: unknown) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && Number.isInteger(value)) return "integer";
  return typeof value;
}

function typeMatches(value: unknown, expected: string) {
  const actual = typeOf(value);
  return actual === expected || (expected === "number" && actual === "integer");
}

export function validateJson(value: unknown, schema: JsonSchema, path = "$"): string[] {
  const problems: string[] = [];
  if (Array.isArray(schema.anyOf)) {
    const branches = (schema.anyOf as JsonSchema[]).map((branch) => validateJson(value, branch, path));
    if (branches.every((branch) => branch.length > 0)) problems.push(`${path}: matches none of the allowed shapes`);
  }
  const types =
    typeof schema.type === "string"
      ? [schema.type]
      : Array.isArray(schema.type)
        ? (schema.type as string[])
        : undefined;
  if (types && !types.some((type) => typeMatches(value, type))) {
    return [...problems, `${path}: expected ${types.join(" or ")}, got ${typeOf(value)}`];
  }
  if ("const" in schema && canonicalJson(value) !== canonicalJson(schema.const)) {
    problems.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((option) => canonicalJson(option) === canonicalJson(value))) {
    problems.push(`${path}: must be one of ${schema.enum.map((option) => JSON.stringify(option)).join(", ")}`);
  }
  if (typeof value === "string") {
    if (typeof schema.minLength === "number" && value.length < schema.minLength)
      problems.push(`${path}: shorter than ${schema.minLength}`);
    if (typeof schema.maxLength === "number" && value.length > schema.maxLength)
      problems.push(`${path}: longer than ${schema.maxLength}`);
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern).test(value))
      problems.push(`${path}: does not match /${schema.pattern}/`);
  }
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) problems.push(`${path}: below ${schema.minimum}`);
    if (typeof schema.maximum === "number" && value > schema.maximum) problems.push(`${path}: above ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems)
      problems.push(`${path}: fewer than ${schema.minItems} items`);
    if (typeof schema.maxItems === "number" && value.length > schema.maxItems)
      problems.push(`${path}: more than ${schema.maxItems} items`);
    if (schema.items && typeof schema.items === "object") {
      value.forEach((item, index) => {
        problems.push(...validateJson(item, schema.items as JsonSchema, `${path}[${index}]`));
      });
    }
  }
  if (typeOf(value) === "object") {
    const record = value as Record<string, unknown>;
    const properties = (schema.properties ?? {}) as Record<string, JsonSchema>;
    for (const key of Array.isArray(schema.required) ? (schema.required as string[]) : []) {
      if (!(key in record)) problems.push(`${path}.${key}: required`);
    }
    for (const [key, child] of Object.entries(properties)) {
      if (key in record) problems.push(...validateJson(record[key], child, `${path}.${key}`));
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(record)) if (!(key in properties)) problems.push(`${path}.${key}: not allowed`);
    }
  }
  return problems;
}
