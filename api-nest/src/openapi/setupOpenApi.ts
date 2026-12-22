import { SwaggerModule } from "@nestjs/swagger";
import { DOCS_PATH, ITINERA_REFERENCE_URL } from "./openApiConstants";
import { openApiDocument } from "./openApiDocument";

import type { INestApplication } from "@nestjs/common";
import type { Response } from "express";

/**
 * Only the JSON, as in the rest of the fleet: no Swagger UI. Itinera reads `/api/docs-json` and is
 * its reference and console, so `/api/docs` redirects there. Built on the first request.
 */
export function setupOpenApi(app: INestApplication) {
  SwaggerModule.setup(DOCS_PATH, app, () => openApiDocument(app), { ui: false, raw: ["json"] });
  app.getHttpAdapter().get(`/${DOCS_PATH}`, (_req: unknown, res: Response) => res.redirect(302, ITINERA_REFERENCE_URL));
}
