import { ForbiddenException } from "@nestjs/common";
import { CSRF_HEADER } from "./session.constants";

import type { Request } from "express";
import type { AppSession } from "./session.d";

export function assertValidCsrfToken(req: Request): AppSession {
  const session = req.session as AppSession;
  const csrfToken = req.headers[CSRF_HEADER];

  if (typeof csrfToken !== "string" || csrfToken !== session.csrfToken) {
    throw new ForbiddenException("Invalid CSRF token");
  }

  return session;
}
