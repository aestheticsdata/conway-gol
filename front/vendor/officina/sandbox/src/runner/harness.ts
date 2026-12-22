// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
// The test harness, as JavaScript evaluated inside QuickJS before the tests. A subset of Vitest's
// describe/it/expect; every failure message names what was expected and what was received, because
// that sentence is what the retry loop hands back to the coder.
export const HARNESS = `
const __opifexTests = [];
const __opifexPrefix = [];
function __opifexFormat(value) {
  if (typeof value === "string") return JSON.stringify(value);
  if (value === undefined) return "undefined";
  if (typeof value === "function") return "[function]";
  if (value instanceof Error) return value.name + ": " + value.message;
  try { return JSON.stringify(value); } catch (_) { return String(value); }
}
function __opifexEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a).filter((key) => a[key] !== undefined);
  const keysB = Object.keys(b).filter((key) => b[key] !== undefined);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => __opifexEqual(a[key], b[key]));
}
function describe(name, body) {
  __opifexPrefix.push(name);
  try { body(); } finally { __opifexPrefix.pop(); }
}
function it(name, body) {
  __opifexTests.push({ name: __opifexPrefix.concat([name]).join(" > "), body });
}
const test = it;
function expect(received) {
  const make = (negated) => {
    const check = (pass, message) => {
      if (pass === negated) throw new Error((negated ? "not: " : "") + message);
    };
    return {
      toBe: (expected) => check(Object.is(received, expected), "expected " + __opifexFormat(expected) + ", received " + __opifexFormat(received)),
      toEqual: (expected) => check(__opifexEqual(received, expected), "expected " + __opifexFormat(expected) + ", received " + __opifexFormat(received)),
      toStrictEqual: (expected) => check(__opifexEqual(received, expected), "expected " + __opifexFormat(expected) + ", received " + __opifexFormat(received)),
      toBeTruthy: () => check(!!received, "expected a truthy value, received " + __opifexFormat(received)),
      toBeFalsy: () => check(!received, "expected a falsy value, received " + __opifexFormat(received)),
      toBeNull: () => check(received === null, "expected null, received " + __opifexFormat(received)),
      toBeUndefined: () => check(received === undefined, "expected undefined, received " + __opifexFormat(received)),
      toBeDefined: () => check(received !== undefined, "expected a defined value"),
      toContain: (item) => check(received != null && received.includes(item), "expected " + __opifexFormat(received) + " to contain " + __opifexFormat(item)),
      toMatch: (pattern) => check(new RegExp(pattern).test(received), "expected " + __opifexFormat(received) + " to match " + String(pattern)),
      toHaveLength: (length) => check(received != null && received.length === length, "expected length " + length + ", received " + (received == null ? "none" : received.length)),
      toBeGreaterThan: (bound) => check(received > bound, "expected more than " + bound + ", received " + __opifexFormat(received)),
      toBeGreaterThanOrEqual: (bound) => check(received >= bound, "expected at least " + bound + ", received " + __opifexFormat(received)),
      toBeLessThan: (bound) => check(received < bound, "expected less than " + bound + ", received " + __opifexFormat(received)),
      toBeLessThanOrEqual: (bound) => check(received <= bound, "expected at most " + bound + ", received " + __opifexFormat(received)),
      toBeCloseTo: (expected, digits) => check(Math.abs(received - expected) < Math.pow(10, -(digits === undefined ? 2 : digits)) / 2, "expected about " + expected + ", received " + __opifexFormat(received)),
      toThrow: (expected) => {
        let thrown;
        try { received(); } catch (error) { thrown = error; }
        const message = thrown && thrown.message !== undefined ? thrown.message : String(thrown);
        const matches = thrown !== undefined && (expected === undefined || (typeof expected === "function" ? thrown instanceof expected : expected instanceof RegExp ? expected.test(message) : message.includes(String(expected))));
        const wanted = typeof expected === "function" ? "a " + expected.name : "an error matching " + String(expected);
        check(matches, thrown === undefined ? "expected the function to throw, and it did not" : "expected " + wanted + ", received " + __opifexFormat(message));
      },
    };
  };
  const matchers = make(false);
  matchers.not = make(true);
  return matchers;
}
function __opifexRun() {
  const results = [];
  for (const entry of __opifexTests) {
    const started = Date.now();
    try {
      entry.body();
      results.push({ name: entry.name, status: "passed", message: "", durationMs: Date.now() - started });
    } catch (error) {
      const message = error && error.message !== undefined ? error.message : String(error);
      results.push({ name: entry.name, status: "failed", message, durationMs: Date.now() - started });
    }
  }
  return JSON.stringify(results);
}
`;
