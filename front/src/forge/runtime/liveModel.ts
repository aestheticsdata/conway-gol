import { GPU_VERDICT, probeGpu } from "@officina/providers";

import type { LiveModelChoice, LiveRefusal } from "@forge/interfaces/liveTypes";
import type { GpuLike } from "@officina/providers";

export const LIVE_REFUSAL = { noWebGpu: "noWebGpu", weakGpu: "weakGpu" } as const;

/** Why this machine cannot run a model in the tab; undefined when it can. Fetches no model code. */
export async function liveRefusal(gpu: GpuLike | undefined): Promise<LiveRefusal | undefined> {
  const report = await probeGpu(gpu);
  if (report.verdict === GPU_VERDICT.absent) return LIVE_REFUSAL.noWebGpu;
  // The short-listed builds compute in 16-bit floats: without them the model fails after its download.
  return report.verdict === GPU_VERDICT.weak || !report.shaderF16 ? LIVE_REFUSAL.weakGpu : undefined;
}

/**
 * The models Go live offers: Officina's short-list, smallest first and never over 1 GB, read from the
 * installed WebLLM so an id is never typed here. Fetches WebLLM.
 */
export async function liveModels(): Promise<LiveModelChoice[]> {
  const { webllmCatalog } = await import("@officina/providers/catalog");
  return webllmCatalog().chat.map(({ id, family, parametersB, sizeGB }) => ({
    id,
    name: `${family} ${parametersB}B`,
    sizeGB,
  }));
}
