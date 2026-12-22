import { CSRF_HEADER, SESSION_COOKIE_NAME } from "@auth/session.constants";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { version } from "../../package.json";
import { applySecurity } from "./applySecurity";
import { OPENAPI_SECURITY, PUBLIC_API_BASE } from "./openApiConstants";

import type { INestApplication } from "@nestjs/common";

const DESCRIPTION = [
  "The API behind CGL Studio (Conway's Game of Life): the catalog of 1,400+ patterns, each user's own " +
    "patterns and favourites, and accounts.",
  "",
  `- **Session:** \`POST /auth/register\` or \`/auth/login\` set the \`${SESSION_COOKIE_NAME}\` cookie ` +
    "(httpOnly, 20 minutes, rolling) and answer the account with its `csrfToken`; `GET /auth/me` answers it again.",
  `- **CSRF:** every unsafe verb behind the session sends that token in \`${CSRF_HEADER}\`.`,
  "- **Patterns** are `.hxf` documents: JSON with `comments` (text lines) and `automata`, a matrix of rows " +
    "where `1` is a live cell and `0` a dead one.",
].join("\n");

/**
 * The OpenAPI document (GOL-7), generated from the controllers and DTOs. The Nest CLI plugin
 * (`nest-cli.json`) reads their types at build time, so the schemas exist only in a `nest` build.
 */
export function openApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("Conway GOL API")
    .setDescription(DESCRIPTION)
    .setVersion(version)
    .addServer(PUBLIC_API_BASE)
    .addCookieAuth(
      SESSION_COOKIE_NAME,
      { type: "apiKey", in: "cookie", name: SESSION_COOKIE_NAME },
      OPENAPI_SECURITY.session,
    )
    .addApiKey(
      { type: "apiKey", in: "header", name: CSRF_HEADER, description: "The session's `csrfToken`." },
      OPENAPI_SECURITY.csrf,
    )
    .build();
  return applySecurity(SwaggerModule.createDocument(app, config));
}
