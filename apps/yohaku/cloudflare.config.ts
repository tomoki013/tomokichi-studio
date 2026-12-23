import { defineConfig } from "cf/config";

// A static-asset Worker: no entrypoint, so nothing served here, 404s included,
// uses the account's daily Worker invocations. Cache headers come from the
// `_headers` file that `staticDelivery()` writes into the build output.
export default defineConfig({
  worker: {
    name: "tomokichi-yohaku",
    compatibilityDate: "2026-07-29",
    previewUrls: true,
    observability: {
      enabled: true,
    },
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
