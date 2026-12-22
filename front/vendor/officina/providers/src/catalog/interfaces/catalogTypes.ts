// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { CATALOG_TIER } from "@providers/catalog/constants";

export type CatalogTier = (typeof CATALOG_TIER)[keyof typeof CATALOG_TIER];

/** The fields of WebLLM's prebuiltAppConfig.model_list entries the catalogue reads. */
export interface PrebuiltModel {
  model_id: string;
  model_type?: number;
  vram_required_MB?: number;
  low_resource_required?: boolean;
  overrides?: { context_window_size?: number };
}

export interface CatalogEntry {
  id: string;
  tier: CatalogTier;
  family: string;
  parametersB: number;
  /** Download size, estimated from the parameter count (shown as ≈). */
  sizeGB: number;
  contextWindow: number;
  vramMB: number;
  lowResource: boolean;
}

export interface ModelCatalog {
  chat: CatalogEntry[];
  embedding?: CatalogEntry;
}
