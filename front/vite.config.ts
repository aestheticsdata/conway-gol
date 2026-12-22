import { defineConfig, loadEnv } from "vite";
import { ALIASES } from "./aliases.config";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || "http://localhost:6300";

  return {
    root: "src",

    base: "/",

    publicDir: "../public",

    server: {
      proxy: {
        "/api": {
          target: apiProxyTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ""),
        },
      },
    },

    resolve: {
      alias: ALIASES,
    },

    // The inference and sandbox workers are modules, and the sandbox one loads its WebAssembly lazily.
    worker: {
      format: "es",
    },

    // Pre-bundled, QuickJS looks for its .wasm beside the bundle, where the dev server has none.
    optimizeDeps: {
      exclude: ["quickjs-emscripten"],
    },

    css: {
      transformer: "lightningcss",
    },

    build: {
      cssMinify: "lightningcss",
      outDir: "../dist",
      emptyOutDir: true,
    },
  };
});
