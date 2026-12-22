import "reflect-metadata";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { AppModule } from "@app/app.module";
import { NestFactory } from "@nestjs/core";
import { openApiDocument } from "./openApiDocument";

/**
 * `pnpm openapi:export`: writes `openapi.json` at the API root, the document `/docs-json` serves.
 * Run from `dist/`, where the CLI plugin has written the schemas. `preview` builds the module graph
 * without instantiating a provider: no database is reached, only the environment has to be there.
 */
async function exportOpenApi() {
  const app = await NestFactory.create(AppModule, { preview: true, logger: ["error"] });
  const target = resolve(process.cwd(), "openapi.json");
  writeFileSync(target, `${JSON.stringify(openApiDocument(app), null, 2)}\n`);
  await app.close();
  console.log(`wrote ${target}`);
}

void exportOpenApi();
