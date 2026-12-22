import { applyDecorators, UseGuards } from "@nestjs/common";
import { ApiExtension } from "@nestjs/swagger";
import { ACCESS_EXTENSION, ROUTE_ACCESS } from "../openapi/openApiConstants";
import { SessionAuthGuard } from "./session-auth.guard";

/** Puts the session guard on a route, and says so in the OpenAPI document. */
export const SessionRoute = () =>
  applyDecorators(UseGuards(SessionAuthGuard), ApiExtension(ACCESS_EXTENSION, ROUTE_ACCESS.session));

/** Open to a guest, but reads the session when there is one. Documentation only: no guard. */
export const OptionalSession = () => ApiExtension(ACCESS_EXTENSION, ROUTE_ACCESS.optionalSession);

/** Reads the pending recovery `verify-passphrase` left in the session. Documentation only: no guard. */
export const RecoverySession = () => ApiExtension(ACCESS_EXTENSION, ROUTE_ACCESS.recoverySession);
