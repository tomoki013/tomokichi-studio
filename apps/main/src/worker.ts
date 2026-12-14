import assetWorker, { type AssetCacheEnv } from "@tomokichi/app-site/asset-cache-worker";
import { apps } from "./data/apps";
import type { JournalSummary } from "./lib/agent/catalog";
import { handleMcp, MCP_PATH } from "./lib/agent/mcp";

/**
 * The main site's Worker: the shared asset Worker, plus the public read-only
 * MCP endpoint at `/mcp`. App data is bundled from `src/data/apps.ts`; the
 * journal is read from `/agent/journal.json`, which the build writes.
 */
async function loadJournal(request: Request, env: AssetCacheEnv): Promise<JournalSummary[]> {
  const response = await env.ASSETS.fetch(new Request(new URL("/agent/journal.json", request.url)));
  if (!response.ok) throw new Error(`journal.json ${response.status}`);
  const body = (await response.json()) as { journal: JournalSummary[] };
  return body.journal;
}

export default {
  async fetch(request: Request, env: AssetCacheEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === MCP_PATH) {
      let journal: Promise<JournalSummary[]> | undefined;
      return handleMcp(request, {
        apps,
        journal: () => {
          journal ??= loadJournal(request, env);
          return journal;
        },
      });
    }
    return assetWorker.fetch(request, env);
  },
};
