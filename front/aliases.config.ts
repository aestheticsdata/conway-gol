import { resolve } from "node:path";

function inFront(path: string) {
  return resolve(__dirname, path);
}

/** The import aliases, shared by Vite and Vitest; `tsconfig.json` holds the same list for the types. */
export const ALIASES = {
  "@app": inFront("src/app"),
  "@assets": inFront("src/assets"),
  "@cell": inFront("src/simulation/cell"),
  "@core": inFront("src/simulation/core"),
  "@data": inFront("src/data"),
  "@grid": inFront("src/simulation/grid"),
  "@infra": inFront("src/platform/infra"),
  "@navigation": inFront("src/app/navigation"),
  "@router": inFront("src/app/router"),
  "@services": inFront("src/platform/services"),
  "@simulation": inFront("src/app/simulation"),
  "@texts": inFront("src/texts/appTexts.ts"),
  "@lib": inFront("src/lib"),
  "@ui": inFront("src/ui"),
  "@views": inFront("src/app/views"),
  "@conway/shared": inFront("../api-nest/src/shared"),
  "@forge": inFront("src/forge"),
  // More specific entries first: Vite takes the first alias that matches.
  "@officina/providers/catalog": inFront("vendor/officina/providers/src/catalog/webllmCatalog.ts"),
  "@officina/providers/inference-worker": inFront("vendor/officina/providers/src/browser/createInferenceWorker.ts"),
  "@officina/sandbox/sandbox-worker": inFront("vendor/officina/sandbox/src/worker/createSandboxWorker.ts"),
  "@officina/engine": inFront("vendor/officina/engine/src/index.ts"),
  "@officina/providers": inFront("vendor/officina/providers/src/index.ts"),
  "@officina/sandbox": inFront("vendor/officina/sandbox/src/index.ts"),
  "@engine": inFront("vendor/officina/engine/src"),
  "@providers": inFront("vendor/officina/providers/src"),
  "@sandbox": inFront("vendor/officina/sandbox/src"),
};
