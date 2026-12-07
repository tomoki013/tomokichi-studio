import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "tomokichi-pictole",
    compatibilityDate: "2026-12-07",
    entrypoint: "../../packages/app-site/src/asset-cache-worker.js",
    previewUrls: true,
    observability: {
      enabled: true,
    },
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
      runWorkerFirst: true,
    },
    domains: ["pictole.tmkch.io"],
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
