import { bindings, defineConfig } from "cf/config";

// The studio's public read-only MCP at mcp.tmkch.io/mcp (packages/agent).
// App data and app-site news are bundled from the sites' own sources at
// deploy; the journal is read from tmkch.io's build through MAIN.
export default defineConfig({
  worker: {
    name: "tomokichi-mcp",
    compatibilityDate: "2026-07-23",
    entrypoint: "src/index.ts",
    domains: ["mcp.tmkch.io"],
    observability: {
      enabled: true,
    },
    env: {
      MAIN: bindings.worker({ worker: "tomokichi-main" }),
    },
  },
});
