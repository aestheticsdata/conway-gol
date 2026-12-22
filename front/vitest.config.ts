import { defineConfig } from "vitest/config";
import { ALIASES } from "./aliases.config";

export default defineConfig({
  resolve: {
    alias: ALIASES,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
