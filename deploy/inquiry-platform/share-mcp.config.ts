// Tomokichi's deployment of inquiry-platform's shared MCP (apps/share-mcp): the one place an AI reads
// what was cleared for sharing in any product's console (Studio, Diary, Zakkary).
// Paths are relative to apps/<app>/ of the pinned inquiry-platform release
// (deploy/inquiry-platform/run.mjs → scripts/deploy.mjs). It has no Secrets.
export default ({ bindings, defineConfig }) =>
  defineConfig({
    worker: {
      name: "tomokichi-inquiry-share-mcp",
      compatibilityDate: "2026-07-23",
      entrypoint: "src/index.ts",
      workersDev: false,
      domains: ["inquiry-mcp.tmkch.io"],
      observability: { enabled: true },
      env: {
        ACCESS_TEAM_DOMAIN: bindings.text("tomoki-ttttt.cloudflareaccess.com"),
        // The Access application "Inquiry share MCP": this hostname only, the Owner only, Managed OAuth.
        ACCESS_AUD: bindings.text(
          "b24ec168f93b1d09cd8db33b73045c54e49c32fbd3919ff35cf9e9ba0b5de8a4",
        ),
        SHARES: bindings.worker({ worker: "tomokichi-admin-core", exportName: "InquiryShares" }),
      },
    },
  });
