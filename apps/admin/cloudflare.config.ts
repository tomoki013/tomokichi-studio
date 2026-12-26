import { bindings, defineConfig } from "cf/config";

// Studio's operator console. inquiry-platform's gateway is API only, so the
// screen lives here and the gateway sits behind it (see src/worker/index.ts).
export default defineConfig({
  worker: {
    name: "tomokichi-admin",
    compatibilityDate: "2026-07-23",
    entrypoint: "src/worker/index.ts",
    // The Access application is attached to this hostname, so it must be the
    // only entrance: no workers.dev URL.
    workersDev: false,
    observability: {
      enabled: true,
    },
    // The Worker sees every request: `/api/*` goes to the gateway, the rest
    // gets security headers on the way out of the asset store.
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: true,
    },
    domains: ["admin.tmkch.io"],
    env: {
      // inquiry-platform's API gateway (deploy/inquiry-platform/admin.config.ts).
      // It has no route of its own; this binding is how it is reached.
      GATEWAY: bindings.worker({
        worker: "tomokichi-admin-web",
      }),
      // The reports of Studio's own apps, to review them (deploy/moderation).
      MODERATION: bindings.worker({
        worker: "moderation-core",
        exportName: "Moderation",
        props: {
          caller: "tomokichi-admin",
          projects: ["remeet", "colorvia", "yohaku", "tmkch-io"],
          can: ["read", "review"],
        },
      }),
      ASSETS: bindings.assets(),
    },
  },
});
