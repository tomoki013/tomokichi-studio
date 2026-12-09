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
        INQUIRY_SHARE_PROJECTS: bindings.json({
          "tomokichi-diary": "INQUIRY_SHARE_DIARY",
          zakkary: "INQUIRY_SHARE_ZAKKARY",
        }),
        DEFAULT_ADMIN_ROLE: bindings.text("admin"),
        EXTERNAL_MAIL_CONSOLES: bindings.json({
          "https://admin.tomokichidiary.com": {
            audience: "edce2137d11aa91a88cb2ee68c87365a53ee0a8026b5694fccce977e02b8e02e",
            projectId: "894c3155-a5ef-42c9-a356-ad97186cf8e4",
          },
        }),
        // The Diary admin's external mail works only the Diary Project
        // (inquiry-platform v0.24.1+). ADMIN_CORE's scope is Studio's own console.
        EXTERNAL_MAIL_CORES: bindings.json({
          "894c3155-a5ef-42c9-a356-ad97186cf8e4": "EXTERNAL_MAIL_CORE_DIARY",
        }),
        EXTERNAL_MAIL_CORE_DIARY: bindings.worker({
          worker: "tomokichi-admin-core",
          exportName: "AdminCore",
          props: {
            scope: {
              services: ["tomokichi-diary"],
            },
          },
        }),
        ADMIN_CORE: bindings.worker({
          worker: "tomokichi-admin-core",
          exportName: "AdminCore",
          props: {
            scope: {
              services: ["remeet", "colorvia", "yohaku", "tmkch-io"],
            },
          },
        }),
        INQUIRY_SHARE_DIARY: bindings.worker({
          worker: "tomokichi-admin-core",
          exportName: "AdminCore",
          props: {
            scope: {
              services: ["tomokichi-diary"],
            },
          },
        }),
        INQUIRY_SHARE_ZAKKARY: bindings.worker({
          worker: "tomokichi-admin-core",
          exportName: "AdminCore",
          props: {
            scope: {
              services: ["zakkary"],
            },
          },
        }),
        INQUIRY_SHARE_REDEEM: bindings.worker({
          worker: "tomokichi-admin-core",
          exportName: "AdminCore",
          props: {
            scope: {
              services: ["remeet", "colorvia", "yohaku", "tmkch-io", "tomokichi-diary", "zakkary"],
            },
          },
        }),
      },
    },
  });
