// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { SOURCE_LANGUAGE, TEST_STATUS } from "@sandbox/runner/constants";

export type TestStatus = (typeof TEST_STATUS)[keyof typeof TEST_STATUS];
export type SourceLanguage = (typeof SOURCE_LANGUAGE)[keyof typeof SOURCE_LANGUAGE];

export interface SandboxLimits {
  timeoutMs: number;
  memoryBytes: number;
  stackBytes: number;
}

export interface SandboxRequest {
  /** The code under test (a module of functions). */
  code: string;
  /** The tests (describe/it/expect), importing the code's functions by name. */
  tests: string;
  language?: SourceLanguage;
  limits?: Partial<SandboxLimits>;
}

export interface TestResult {
  name: string;
  status: TestStatus;
  message: string;
  durationMs: number;
}

export interface SandboxResult {
  passed: number;
  failed: number;
  tests: TestResult[];
  stdout: string;
  /** The code or the tests could not run at all (syntax, interrupt, memory). */
  error?: string;
  durationMs: number;
}

/** Anything that runs a sandbox request: the QuickJS runner directly, or the worker client. */
export interface SandboxRunner {
  run(request: SandboxRequest): Promise<SandboxResult>;
}

export interface EvaluationFailure {
  file: string;
  failure: unknown;
  stdout: string[];
  started: number;
  timeoutMs: number;
}
