// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CATALOG_TIER } from "@providers/catalog/constants";

import type {
  CatalogEntry,
  CatalogTier,
  ModelCatalog,
  PrebuiltModel,
} from "@providers/catalog/interfaces/catalogTypes";

// The short-list is computed from the installed package's own model list, never typed from memory
// (brief: "never hardcode model ids"): chat models that are instruction-tuned and 4-bit (q4f16_1),
// one per size tier, Coder families first; plus the smallest embedding model.

const QUANTISATION = "q4f16_1";
/** Bits per weight of a 4-bit MLC build, scales and metadata included: the "≈ GB" estimate. */
const BITS_PER_WEIGHT = 4.5;
const MODEL_TYPE_EMBEDDING = 1;

// Owner's rule (2026-11-07): a visitor's browser downloads at most 1 GB, and only free models. So the
// short-list is a "tiny" and a "fast" tier under that cap; the larger tiers only exist when asked for.
const TIERS: { tier: CatalogTier; min: number; max: number }[] = [
  { tier: CATALOG_TIER.tiny, min: 0.3, max: 0.9 },
  { tier: CATALOG_TIER.fast, min: 1, max: 2 },
  { tier: CATALOG_TIER.balanced, min: 3, max: 4 },
  { tier: CATALOG_TIER.large, min: 7, max: 8 },
];

/** The default cap on a model's download, in GB. */
export const MAX_DOWNLOAD_GB = 1;

/** "Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC" → 1.5 */
export function parameterBillions(modelId: string) {
  const match = modelId.match(/-(\d+(?:\.\d+)?)B(?:-|$)/i);
  return match ? Number(match[1]) : undefined;
}

function toEntry(model: PrebuiltModel, tier: CatalogTier): CatalogEntry {
  const billions = parameterBillions(model.model_id) ?? 0;
  return {
    id: model.model_id,
    tier,
    family: model.model_id.split("-").slice(0, 2).join(" "),
    parametersB: billions,
    sizeGB: Math.round(((billions * BITS_PER_WEIGHT) / 8) * 10) / 10,
    contextWindow: model.overrides?.context_window_size ?? 4096,
    vramMB: Math.round(model.vram_required_MB ?? 0),
    lowResource: model.low_resource_required ?? false,
  };
}

function score(model: PrebuiltModel) {
  const id = model.model_id;
  // Coder models first (the demo writes code), then the full context window, then the newer family.
  return (/Coder/i.test(id) ? 100 : 0) + (/-1k$/.test(id) ? 0 : 10) + (/Qwen2\.5|Llama-3\.2|Phi-3\.5/.test(id) ? 1 : 0);
}

/**
 * The general-purpose sibling of a code-tuned entry: the same family, size and build without "Coder"
 * ("Qwen2.5-Coder-1.5B-Instruct-…" → "Qwen2.5-1.5B-Instruct-…"), when the list has one. For an app whose
 * models read prose rather than write code.
 */
export function generalSibling(models: PrebuiltModel[], entry: CatalogEntry): CatalogEntry | undefined {
  const id = entry.id.replace("-Coder", "");
  const sibling = id === entry.id ? undefined : models.find((model) => model.model_id === id);
  return sibling ? toEntry(sibling, entry.tier) : undefined;
}

export function buildCatalog(models: PrebuiltModel[], maxDownloadGB: number = MAX_DOWNLOAD_GB): ModelCatalog {
  const chat = models.filter(
    (model) =>
      (model.model_type ?? 0) === 0 && /Instruct/i.test(model.model_id) && model.model_id.includes(QUANTISATION),
  );
  const tiers = TIERS.flatMap(({ tier, min, max }) => {
    const candidates = chat
      .filter((model) => {
        const billions = parameterBillions(model.model_id);
        return billions !== undefined && billions >= min && billions <= max;
      })
      .sort((a, b) => score(b) - score(a) || a.model_id.localeCompare(b.model_id));
    const best = candidates[0];
    return best ? [toEntry(best, tier)] : [];
  }).filter((entry) => entry.sizeGB <= maxDownloadGB);
  const embedding = models
    .filter((model) => model.model_type === MODEL_TYPE_EMBEDDING)
    .sort((a, b) => (a.vram_required_MB ?? 0) - (b.vram_required_MB ?? 0))[0];
  return {
    chat: tiers,
    ...(embedding ? { embedding: toEntry(embedding, CATALOG_TIER.embedding) } : {}),
  };
}
