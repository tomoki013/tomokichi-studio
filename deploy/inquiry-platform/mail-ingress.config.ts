// Tomokichi's deployment of inquiry-platform's mail Worker (apps/mail-ingress).
// Paths are relative to apps/<app>/ of the pinned inquiry-platform release
// (deploy/inquiry-platform/run.mjs → scripts/deploy.mjs). Secrets are not here:
// set them with `cf workers secrets update <NAME> --worker tomokichi-mail-ingress --type secret_text`.
export default ({ bindings, defineConfig }) =>
  defineConfig({
    worker: {
      name: "tomokichi-mail-ingress",
      compatibilityDate: "2026-07-23",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "src/index.ts",
      workersDev: false,
      observability: { enabled: true },
      env: {
        PII_REQUIRED: bindings.text("true"),
        SUPPORT_EMAIL: bindings.text("support@tmkch.io"),
        APP_MAIL_ROUTES: bindings.text(
          '[{"address":"support@zakkary.app","projectSlug":"zakkary","forwardEmail":"zakkary001@gmail.com"},{"address":"tech@zakkary.app","projectSlug":"zakkary","forwardEmail":"zakkary001@gmail.com"},{"address":"sales@zakkary.app","projectSlug":"zakkary","forwardEmail":"zakkary001@gmail.com"},{"address":"contact@tomokichidiary.com","projectSlug":"tomokichi-diary","forwardEmail":"tomokichidiary@gmail.com"}]',
        ),
        MAX_STORED_BYTES: bindings.text("5242880"),
        MAIL_IMPORT_TRUST_CLOUDFLARE_MX: bindings.text("true"),
        MAIL_CORE: bindings.worker({ worker: "tomokichi-admin-core", exportName: "MailIngress" }),
        PRIVATE_FILES: bindings.r2({ name: "tomokichi-admin-files" }),
      },
    },
  });
