import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "tomokichi-quiet-solitaire",
    compatibilityDate: "2026-08-07",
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
    domains: ["solitaire.tmkch.io"],
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
