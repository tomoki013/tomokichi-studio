import { handleMcp, MCP_PATH } from "@tomokichi/agent/mcp";
import type { JournalSummary } from "@tomokichi/agent/types";
import { SITE_ORIGINS } from "@tomokichi/app-site/urls";
import { apps, news } from "./sources";

export interface Env {
  /** Service binding to tomokichi-main (tmkch.io), for `/agent/journal.json`. */
  MAIN: { fetch(request: Request): Promise<Response> };
  MCP_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const JOURNAL_TTL_MS = 5 * 60_000;
let journalCache: { at: number; entries: Promise<JournalSummary[]> } | undefined;

/** tmkch.io writes its published journal at build; keep it for a few minutes. */
function journal(env: Env): Promise<JournalSummary[]> {
  if (journalCache && Date.now() - journalCache.at < JOURNAL_TTL_MS) return journalCache.entries;
  const entries = env.MAIN.fetch(new Request(`${SITE_ORIGINS.main}/agent/journal.json`)).then(
    async (response) => {
      if (!response.ok) throw new Error(`journal.json ${response.status}`);
      return ((await response.json()) as { journal: JournalSummary[] }).journal;
    },
  );
  journalCache = { at: Date.now(), entries };
  entries.catch(() => {
    if (journalCache?.entries === entries) journalCache = undefined;
  });
  return entries;
}

/** Everything here is public, so a limiter that is missing or failing lets the request through. */
async function withinRate(request: Request, env: Env): Promise<boolean> {
  try {
    const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
    return (await env.MCP_LIMITER?.limit({ key }))?.success ?? true;
  } catch {
    return true;
  }
}

const ROBOTS = "User-agent: *\nDisallow: /\n";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === MCP_PATH)
      return handleMcp(
        request,
        { apps, news, journal: () => journal(env) },
        {
          allow: () => withinRate(request, env),
          onCall: (call) => console.log(JSON.stringify({ event: "mcp.tool", ...call })),
        },
      );
    if (pathname === "/robots.txt")
      return new Response(ROBOTS, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (pathname === "/" || pathname === "/health")
      return Response.json(
        {
          // tomokichi-status S07 watches for `"status":"ok"`.
          status: "ok",
          name: "Tomokichi Studio MCP",
          endpoint: `${SITE_ORIGINS.services.mcp.public}${MCP_PATH}`,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    return new Response("Not found", { status: 404 });
  },
};
