import cells from "@core/cells.ts?raw";
import constants from "@core/constants.ts?raw";
import measure from "@core/measure.ts?raw";
import stateHistory from "@core/stateHistory.ts?raw";
import step from "@core/step.ts?raw";
import { stripTypes, toScript } from "@officina/sandbox";

/**
 * The app's own Life core as one plain script, for QuickJS: the pattern is measured by the very code the
 * canvas telemetry uses, not by a copy of it. A file comes after the ones it imports from.
 */
export const CORE_SOURCE = [constants, cells, step, stateHistory, measure]
  .map((source) => toScript(stripTypes(source)))
  .join("\n");
