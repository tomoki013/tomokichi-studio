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
      // Per address. Chat services share addresses between their users, so this
      // stops floods, not ordinary use.
      MCP_LIMITER: bindings.rateLimit({
        namespace: "2006",
        simple: { limit: 120, period: 60 },
      }),
      MAIN: bindings.worker({ worker: "tomokichi-main" }),
    },
  },
});
