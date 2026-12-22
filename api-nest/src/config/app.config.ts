import path from "node:path";
import { registerAs } from "@nestjs/config";

export interface AppConfig {
  port: number;
  catalogDir: string;
  /** `/docs-json`, the OpenAPI document. On unless `OPENAPI_ENABLED=false`. */
  openApiEnabled: boolean;
}

export default registerAs(
  "app",
  (): AppConfig => ({
    port: Number.parseInt(process.env.PORT ?? "", 10),
    catalogDir: path.resolve(process.env.CATALOG_DIR ?? ""),
    openApiEnabled: process.env.OPENAPI_ENABLED !== "false",
  }),
);
