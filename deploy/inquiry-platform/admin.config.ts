// Tomokichi's deployment of inquiry-platform's API gateway (apps/admin): tomokichi-admin-web, reached only from Studio's console over a Service Binding.
// Paths are relative to apps/<app>/ of the pinned inquiry-platform release
// (deploy/inquiry-platform/run.mjs → scripts/deploy.mjs). Secrets are not here:
// set them with `cf workers secrets update <NAME> --worker tomokichi-admin-web --type secret_text`.
export default ({ bindings, defineConfig }) =>
  defineConfig({
    worker: {
      name: "tomokichi-admin-web",
      compatibilityDate: "2026-07-23",
      entrypoint: "src/worker/index.ts",
      workersDev: false,
      observability: { enabled: true },
      env: {
        ACCESS_TEAM_DOMAIN: bindings.text("tomoki-ttttt.cloudflareaccess.com"),
        ACCESS_AUD: bindings.text(
          "9863cfa41b1979226ae61a717e47100dccac18c83a4e14ac7248ff7a8e696599",
        ),
        ADMIN_ORIGIN: bindings.text("https://admin.tmkch.io"),
        ENVIRONMENT: bindings.text("production"),
        ENABLE_INQUIRY_MCP: bindings.text("true"),
        ALLOW_INQUIRY_REPLY_SUBJECT: bindings.text("true"),
        DEFAULT_ADMIN_ROLE: bindings.text("admin"),
        ADMIN_CORE: bindings.worker({
          worker: "tomokichi-admin-core",
          exportName: "AdminCore",
          props: {
            scope: {
              services: ["remeet", "colorvia", "yohaku", "tmkch-io"],
            },
          },
        }),
      },
    },
  });
