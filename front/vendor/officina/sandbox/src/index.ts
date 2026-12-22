// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// @officina/sandbox — runs generated code and its tests in QuickJS under hard limits, and the test gate.
// The worker is a separate entry: `@officina/sandbox/sandbox-worker`.

export { createTestGateKind } from "@sandbox/gate/testGateKind";
export { DEFAULT_LIMITS, SOURCE_LANGUAGE, TEST_STATUS } from "@sandbox/runner/constants";
export { HARNESS } from "@sandbox/runner/harness";
export { QuickJsRunner } from "@sandbox/runner/QuickJsRunner";
export { toScript } from "@sandbox/runner/toScript";
export { StripError, stripTypes } from "@sandbox/strip/stripTypes";
export { tokenize } from "@sandbox/strip/tokenize";
export { KILL_MARGIN_MS } from "@sandbox/worker/constants";
export { SandboxClient } from "@sandbox/worker/SandboxClient";

export type * from "@sandbox/runner/interfaces/runnerTypes";
export type * from "@sandbox/strip/interfaces/stripTypes";
export type * from "@sandbox/worker/interfaces/workerTypes";
