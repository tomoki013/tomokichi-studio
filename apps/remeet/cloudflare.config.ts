import { bindings, defineConfig } from "cf/config";

// The Remeet Worker: the invitation landing page and the associated-domains
// file. Everything else — every page of the site — is delegated to the same
// shared asset-cache Worker as before.
//
// No database and no secrets live here: the invitation data is behind
// `api.tmkch.io/remeet/v1`, which this Worker only ever asks for a code.
// Build settings (assets directory, the font Data rule) are in wrangler.config.ts.
export default defineConfig({
  worker: {
    name: "tomokichi-remeet",
    compatibilityDate: "2026-07-23",
    entrypoint: "src/worker/index.ts",
    // Served only from its own domain (attached in the dashboard).
    workersDev: false,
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
      INVITE_API_ORIGIN: bindings.text("https://api.tmkch.io"),
      APPLE_APP_ID: bindings.text("7GU925RQ99.io.tmkch.remeet"),
      APP_STORE_URL: bindings.text("https://apps.apple.com/app/id6798387704"),
      ASSETS: bindings.assets(),
    },
  },
});
