import type { RunExport } from "@officina/engine";

const files = import.meta.glob<RunExport>("./*.json", { eager: true, import: "default" });

/** Real runs of the pipeline on a local model, written by `scripts/recordForge.mjs`; none is edited. */
export const RECORDINGS = Object.values(files);
