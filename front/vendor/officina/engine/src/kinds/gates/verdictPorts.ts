// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { NodePorts } from "@engine/kinds/interfaces/kindTypes";

export const VERDICT_SCHEMA = { type: "object", required: ["pass", "reasons"] };

export function gatePorts(extraIn: NodePorts["in"] = []): NodePorts {
  return { in: [{ name: "in", schema: {} }, ...extraIn], out: [{ name: "verdict", schema: VERDICT_SCHEMA }] };
}

export function summarizeVerdict(outputs: Record<string, unknown>) {
  const verdict = outputs.verdict as { pass?: boolean; reasons?: string[] } | undefined;
  if (!verdict) return "—";
  return verdict.pass ? "pass" : `fail · ${verdict.reasons?.length ?? 0} reasons`;
}
