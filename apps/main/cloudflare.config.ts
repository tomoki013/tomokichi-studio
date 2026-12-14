import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "tomokichi-main",
    compatibilityDate: "2026-07-23",
    // The shared asset Worker plus the public MCP endpoint (src/lib/agent).
    entrypoint: "src/worker.ts",
    observability: {
      enabled: true,
    },
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
      runWorkerFirst: true,
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
