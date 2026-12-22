import { RECORDINGS } from "@forge/recordings";
import { ForgeRuntime } from "@forge/runtime/ForgeRuntime";
import { createForgeWorkers } from "@forge/runtime/workers";

/** The Forge as the page runs it. Imported on the first run only: this is the whole weight of the mode. */
export function createForgeRuntime() {
  return new ForgeRuntime({ recordings: RECORDINGS, ...createForgeWorkers() });
}
