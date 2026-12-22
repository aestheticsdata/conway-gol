import { ACCESS_EXTENSION, OPENAPI_SECURITY, ROUTE_ACCESS } from "./openApiConstants";

import type { OpenAPIObject } from "@nestjs/swagger";

const SAFE_METHODS = new Set(["get", "head", "options"]);
const UNAUTHORIZED = { description: "No session, or an expired one" };
const CSRF_REFUSED = { description: "Missing or wrong x-csrf-token" };

type MarkedOperation = Record<string, unknown> & { responses: Record<string, unknown> };

/** One requirement: every scheme in it is needed together. */
const needs = (...schemes: string[]) => Object.fromEntries(schemes.map((scheme) => [scheme, []]));

function isOperation(value: unknown): value is MarkedOperation {
  return typeof value === "object" && value !== null && "responses" in value;
}

/**
 * Every operation gets the security its route really applies, derived from the decorator that puts
 * the guard on (`SessionRoute`, `OptionalSession`, `RecoverySession`): the document and the guards
 * cannot disagree. A route without one is public, and says so with an empty requirement list.
 */
export function applySecurity(doc: OpenAPIObject) {
  for (const item of Object.values(doc.paths)) {
    for (const [method, operation] of Object.entries(item)) {
      if (!isOperation(operation)) continue;
      const access = operation[ACCESS_EXTENSION];
      delete operation[ACCESS_EXTENSION];

      if (access === ROUTE_ACCESS.session) {
        const unsafe = !SAFE_METHODS.has(method);
        operation.security = [
          unsafe ? needs(OPENAPI_SECURITY.session, OPENAPI_SECURITY.csrf) : needs(OPENAPI_SECURITY.session),
        ];
        operation.responses["401"] ??= UNAUTHORIZED;
        if (unsafe) operation.responses["403"] ??= CSRF_REFUSED;
      } else if (access === ROUTE_ACCESS.optionalSession) {
        operation.security = [{}, needs(OPENAPI_SECURITY.session)];
      } else if (access === ROUTE_ACCESS.recoverySession) {
        operation.security = [needs(OPENAPI_SECURITY.session)];
      } else {
        operation.security = [];
      }
    }
  }
  return doc;
}
