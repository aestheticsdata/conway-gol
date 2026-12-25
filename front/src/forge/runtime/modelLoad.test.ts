import { LOAD_PHASE, NO_LOAD, withBytes, withReport } from "@forge/runtime/modelLoad";
import { describe, expect, it } from "vitest";

const MB = 1e6;

const begun = { fraction: 0, text: "Start to fetch params" };
const fetched = (fraction: number) => ({ fraction, text: "Fetching param cache[1/8]: 65MB fetched." });
const loaded = (fraction: number) => ({ fraction, text: "Loading model from cache[1/8]: 65MB loaded." });

describe("the loading of a model", () => {
  it("moves with the bytes, before the first file is complete", () => {
    const load = withBytes(withReport(NO_LOAD, begun), 30 * MB, 0.3);
    expect(load).toEqual({ phase: LOAD_PHASE.downloading, fraction: 0.1, bytes: 30 * MB });
  });

  it("never goes back when a report is behind the bytes", () => {
    expect(withReport(withBytes(NO_LOAD, 150 * MB, 0.3), fetched(0.2)).fraction).toBe(0.5);
  });

  it("does not call a download complete on an estimate", () => {
    expect(withBytes(NO_LOAD, 900 * MB, 0.8).fraction).toBe(0.99);
  });

  it("keeps counting when a resumed download reports its cached files first", () => {
    const resumed = withBytes(withReport(NO_LOAD, fetched(0.6)), 10 * MB, 0.3);
    expect(resumed).toEqual({ phase: LOAD_PHASE.downloading, fraction: 0.6, bytes: 10 * MB });
  });

  it("starts the model once the download is complete, and ignores a late count", () => {
    const starting = withReport(withReport(withBytes(NO_LOAD, 278 * MB, 0.3), fetched(1)), loaded(0.24));
    expect(starting).toMatchObject({ phase: LOAD_PHASE.starting, fraction: 0.24 });
    expect(withBytes(starting, MB, 0.3)).toEqual(starting);
  });

  it("goes straight to starting when the weights are cached", () => {
    const load = withReport(withReport(NO_LOAD, begun), loaded(0.24));
    expect(load).toEqual({ phase: LOAD_PHASE.starting, fraction: 0.24, bytes: 0 });
  });
});
