import { defineConfig } from "cf/config";

// Assets-only Worker: `pnpm deploy` builds the Astro site and uploads dist/ with
// `cf deploy ./dist`.
export default defineConfig({
  worker: {
    name: "tomokichi-__APP_SLUG__",
    compatibilityDate: "__APP_DATE__",
    observability: { enabled: true },
  },
});
