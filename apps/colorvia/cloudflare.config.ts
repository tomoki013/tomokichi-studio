import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "tomokichi-colorvia",
    compatibilityDate: "2026-07-23",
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
    env: {
      APPLE_APP_ID: bindings.text("7GU925RQ99.io.tmkch.colorvia"),
      APP_STORE_URL: bindings.text("https://apps.apple.com/app/id6798378768"),
      UNIVERSAL_LINK_PATHS: bindings.text('["/open"]'),
      ASSETS: bindings.assets(),
    },
  },
});
