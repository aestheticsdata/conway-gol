// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { applyOps, staleNodes } from "@engine/patch/applyOps";
import { validatePipeline } from "@engine/spec/validate";

import type { NodeKindRegistry } from "@engine/kinds/registry";
import type { Patch, PatchCheck } from "@engine/patch/interfaces/patchTypes";
import type { PipelineSpec } from "@engine/spec/interfaces/specTypes";

/** Whether a patch applies to a pipeline and leaves it valid for these kinds; nothing is changed. */
export function checkPatch(pipeline: PipelineSpec, patch: Patch, registry: NodeKindRegistry): PatchCheck {
  let after: PipelineSpec;
  try {
    after = applyOps(pipeline, patch.ops);
  } catch (error) {
    return { ok: false, issues: [error instanceof Error ? error.message : String(error)] };
  }
  const validation = validatePipeline(after, registry);
  if (!validation.ok) return { ok: false, issues: validation.issues };
  return { ok: true, after, stale: staleNodes(pipeline, after) };
}
