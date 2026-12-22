import { describe, expect, it } from "vitest";
import { applySecurity } from "./applySecurity";
import { ACCESS_EXTENSION, ROUTE_ACCESS } from "./openApiConstants";

import type { OpenAPIObject } from "@nestjs/swagger";

/** Operations as Swagger leaves them: extensions (`x-…`) are not in `OperationObject`'s type. */
const doc = (paths: Record<string, unknown>) =>
  ({ openapi: "3.0.0", info: { title: "t", version: "1" }, paths }) as unknown as OpenAPIObject;

describe("applySecurity", () => {
  it("asks for the session on a guarded read, and the CSRF token with it on a write", () => {
    const marked = () => ({ responses: {}, [ACCESS_EXTENSION]: ROUTE_ACCESS.session });
    const { paths } = applySecurity(doc({ "/x": { get: marked(), post: marked() } }));

    expect(paths["/x"].get?.security).toEqual([{ session: [] }]);
    expect(Object.keys(paths["/x"].get?.responses ?? {})).toEqual(["401"]);
    expect(paths["/x"].post?.security).toEqual([{ session: [], csrf: [] }]);
    expect(Object.keys(paths["/x"].post?.responses ?? {})).toEqual(["401", "403"]);
  });

  it("marks an unguarded route as public", () => {
    const { paths } = applySecurity(doc({ "/health": { get: { responses: {} } } }));
    expect(paths["/health"].get?.security).toEqual([]);
  });

  it("lets a guest through where the session is optional", () => {
    const operation = { responses: {}, [ACCESS_EXTENSION]: ROUTE_ACCESS.optionalSession };
    const { paths } = applySecurity(doc({ "/list": { get: operation } }));
    expect(paths["/list"].get?.security).toEqual([{}, { session: [] }]);
  });

  it("asks for the cookie alone on a pending recovery", () => {
    const operation = { responses: {}, [ACCESS_EXTENSION]: ROUTE_ACCESS.recoverySession };
    const { paths } = applySecurity(doc({ "/reset": { post: operation } }));
    expect(paths["/reset"].post?.security).toEqual([{ session: [] }]);
  });

  it("drops the marker and keeps a response the route documents itself", () => {
    const own = { description: "Invalid credentials" };
    const operation = { responses: { 401: own }, [ACCESS_EXTENSION]: ROUTE_ACCESS.session };
    const { paths } = applySecurity(doc({ "/me": { get: operation } }));
    expect(paths["/me"].get).not.toHaveProperty(ACCESS_EXTENSION);
    expect(paths["/me"].get?.responses["401"]).toEqual(own);
  });
});
