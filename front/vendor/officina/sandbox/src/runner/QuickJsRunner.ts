// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { DEFAULT_LIMITS, SOURCE_LANGUAGE, TEST_STATUS } from "@sandbox/runner/constants";
import { HARNESS } from "@sandbox/runner/harness";
import { toScript } from "@sandbox/runner/toScript";
import { StripError, stripTypes } from "@sandbox/strip/stripTypes";
import { getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";

import type {
  EvaluationFailure,
  SandboxLimits,
  SandboxRequest,
  SandboxResult,
  SandboxRunner,
  TestResult,
} from "@sandbox/runner/interfaces/runnerTypes";
import type { QuickJSContext, QuickJSWASMModule } from "quickjs-emscripten";

// Runs generated code and its tests in a fresh QuickJS runtime: its own heap (memory limit), its own
// stack limit, and an interrupt handler QuickJS polls while executing, which stops it at the deadline:
// an infinite loop ends as an "interrupted" error, not a hung tab. The guest has no fetch, no timers, no
// DOM, no host objects; only the harness and a console whose output is captured.

function message(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    const { name, message: text } = error as { name?: string; message?: string };
    return name ? `${name}: ${text}` : String(text);
  }
  return String(error);
}

export class QuickJsRunner implements SandboxRunner {
  private readonly load: () => Promise<QuickJSWASMModule>;

  constructor(load: () => Promise<QuickJSWASMModule> = getQuickJS) {
    this.load = load;
  }

  public async run(request: SandboxRequest): Promise<SandboxResult> {
    const started = Date.now();
    const limits: SandboxLimits = { ...DEFAULT_LIMITS, ...request.limits };
    let code: string;
    let tests: string;
    try {
      const language = request.language ?? SOURCE_LANGUAGE.ts;
      code = toScript(language === SOURCE_LANGUAGE.ts ? stripTypes(request.code) : request.code);
      tests = toScript(language === SOURCE_LANGUAGE.ts ? stripTypes(request.tests) : request.tests);
    } catch (error) {
      const reason = error instanceof StripError ? error.message : message(error);
      return {
        passed: 0,
        failed: 0,
        tests: [],
        stdout: "",
        error: `could not prepare the code: ${reason}`,
        durationMs: 0,
      };
    }

    const quickjs = await this.load();
    const runtime = quickjs.newRuntime();
    runtime.setMemoryLimit(limits.memoryBytes);
    runtime.setMaxStackSize(limits.stackBytes);
    runtime.setInterruptHandler(shouldInterruptAfterDeadline(started + limits.timeoutMs));
    const vm = runtime.newContext();
    const stdout: string[] = [];
    try {
      this.installConsole(vm, stdout);
      const steps: [string, string][] = [
        ["harness.js", HARNESS],
        ["code.js", code],
        ["tests.js", tests],
      ];
      for (const [file, source] of steps) {
        const result = vm.evalCode(source, file);
        if (result.error) {
          const failure = vm.dump(result.error);
          result.error.dispose();
          return this.failure({ file, failure, stdout, started, timeoutMs: limits.timeoutMs });
        }
        result.value.dispose();
      }
      const ran = vm.evalCode("__opifexRun()", "run.js");
      if (ran.error) {
        const failure = vm.dump(ran.error);
        ran.error.dispose();
        return this.failure({ file: "tests.js", failure, stdout, started, timeoutMs: limits.timeoutMs });
      }
      const results = JSON.parse(vm.getString(ran.value)) as TestResult[];
      ran.value.dispose();
      const passed = results.filter((test) => test.status === TEST_STATUS.passed).length;
      return {
        passed,
        failed: results.length - passed,
        tests: results,
        stdout: stdout.join("\n"),
        ...(results.length === 0 ? { error: "the tests define no test case" } : {}),
        durationMs: Date.now() - started,
      };
    } finally {
      vm.dispose();
      runtime.dispose();
    }
  }

  private failure(failed: EvaluationFailure): SandboxResult {
    const text = message(failed.failure);
    const interrupted = /interrupted/i.test(text);
    const reason = interrupted ? `stopped after ${failed.timeoutMs} ms (an infinite loop?)` : text;
    return {
      passed: 0,
      failed: 0,
      tests: [],
      stdout: failed.stdout.join("\n"),
      error: `${failed.file}: ${reason}`,
      durationMs: Date.now() - failed.started,
    };
  }

  private installConsole(vm: QuickJSContext, stdout: string[]) {
    const console = vm.newObject();
    for (const level of ["log", "info", "warn", "error"]) {
      const handle = vm.newFunction(level, (...args) => {
        stdout.push(
          args.map((arg) => (vm.typeof(arg) === "string" ? vm.getString(arg) : JSON.stringify(vm.dump(arg)))).join(" "),
        );
      });
      vm.setProp(console, level, handle);
      handle.dispose();
    }
    vm.setProp(vm.global, "console", console);
    console.dispose();
  }
}
