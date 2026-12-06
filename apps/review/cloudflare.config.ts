import { bindings, defineConfig } from "cf/config";

// review.tmkch.io has no workspace package (dependency-free generator, see README):
// `pnpm deploy:review` runs cf from the repository root's devDependencies.

export default defineConfig({
  worker: {
    name: "tomokichi-review",
    compatibilityDate: "2026-08-20",
    entrypoint: "../../packages/app-site/src/asset-cache-worker.js",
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
