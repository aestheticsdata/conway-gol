// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { valueAt } from "@engine/spec/condition";

// Prompt templates: `{{path}}` inserts a value (objects as pretty JSON), `{{#if path}}…{{/if}}` keeps
// its body only when the value is present and not empty. Nesting is allowed. Nothing else: a
// template is data the user edits mid-run, so it must not be able to run code.

const BLOCK = /\{\{#if\s+([\w.-]+)\s*\}\}((?:(?!\{\{#if)[\s\S])*?)\{\{\/if\}\}/;
const VARIABLE = /\{\{\s*([\w.-]+)\s*\}\}/g;

function present(value: unknown) {
  if (value === undefined || value === null || value === false || value === "") return false;
  return !(Array.isArray(value) && value.length === 0);
}

function show(value: unknown) {
  if (value === undefined || value === null) return "";
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

export function renderTemplate(template: string, variables: Record<string, unknown>) {
  let text = template;
  for (let match = BLOCK.exec(text); match; match = BLOCK.exec(text)) {
    const [whole, path = "", body = ""] = match;
    text = text.replace(whole, present(valueAt(variables, path)) ? body : "");
  }
  return text.replace(VARIABLE, (_, path: string) => show(valueAt(variables, path)));
}

/** The variable names a template reads, for the inspector's "3 vars" count. */
export function templateVariables(template: string) {
  const names = new Set<string>();
  for (const [, path = ""] of template.matchAll(/\{\{#if\s+([\w.-]+)\s*\}\}/g)) names.add(path);
  for (const [, path = ""] of template.matchAll(VARIABLE)) names.add(path);
  return [...names];
}
