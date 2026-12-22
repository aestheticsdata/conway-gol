// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { prebuiltAppConfig } from "@mlc-ai/web-llm";
import { buildCatalog, generalSibling } from "@providers/catalog/catalog";

import type { CatalogEntry } from "@providers/catalog/interfaces/catalogTypes";

/** The short-list, from the WebLLM version actually installed. */
export function webllmCatalog() {
  return buildCatalog(prebuiltAppConfig.model_list);
}

/** The general-purpose sibling of a code-tuned entry, when the installed WebLLM lists one. */
export function webllmGeneralSibling(entry: CatalogEntry) {
  return generalSibling(prebuiltAppConfig.model_list, entry);
}

/** Where the installed WebLLM downloads a model from: its weights and its compiled library. */
export function webllmSources(modelId: string) {
  const record = prebuiltAppConfig.model_list.find((candidate) => candidate.model_id === modelId);
  return record ? [record.model, record.model_lib] : [];
}
