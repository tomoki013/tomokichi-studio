import { agentTools } from "./agent-tools";
import { appSiteUrl, SITE_ORIGINS } from "./urls";

/**
 * WebMCP for every Tomokichi site (tmkch.io and the app sites). Registers the
 * studio's read-only tools with an agent in the visitor's browser; reads go to
 * the shared Remote MCP at mcp.tmkch.io without credentials, so every site
 * and every remote agent gets the same answers.
 *
 * `open_page` is the only browser-side tool. It moves this tab to a page on
 * tmkch.io or on an app's site, nowhere else.
 */

export const MCP_ENDPOINT = `${SITE_ORIGINS.services.mcp.public}/mcp`;

type ToolResult = {
  content: { type: "text"; text: string }[];
  structuredContent?: unknown;
  isError?: boolean;
};

interface ModelContext {
  registerTool: (tool: object, options?: { signal: AbortSignal }) => unknown;
  unregisterTool?: (name: string) => void;
}

const failure = (text: string): ToolResult => ({
  content: [{ type: "text", text }],
  isError: true,
});

async function callRemoteTool(endpoint: string, name: string, input: unknown): Promise<ToolResult> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      signal: AbortSignal.timeout(12_000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": "2025-11-25",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method: "tools/call",
        params: { name, arguments: input ?? {} },
      }),
    });
    const body = response.ok ? ((await response.json()) as { result?: ToolResult }) : null;
    return body?.result ?? failure("Studio information is unavailable.");
  } catch {
    return failure("Studio information is unavailable.");
  }
}

/** Page paths only: no files, queries, or other hosts. */
const PAGE_PATH = /^\/(?:[a-z0-9-]+\/){0,3}(?:[a-z0-9-]+)?$/;
const ANCHOR = /^[a-z0-9-]{1,64}$/;
const SITE_SLUG = /^[a-z0-9-]{1,64}$/;

/**
 * Resolves an open_page request to a URL on a Tomokichi site.
 * `site` is "main" (tmkch.io), an app slug, or omitted for the current site.
 */
export function pageUrl(input: unknown, currentOrigin: string): string | undefined {
  if (!input || typeof input !== "object") return undefined;
  const { site, path, anchor } = input as { site?: unknown; path?: unknown; anchor?: unknown };
  if (typeof path !== "string" || !PAGE_PATH.test(path)) return undefined;
  if (anchor !== undefined && (typeof anchor !== "string" || !ANCHOR.test(anchor)))
    return undefined;
  let origin: string;
  if (site === undefined) origin = currentOrigin;
  else if (site === "main") origin = SITE_ORIGINS.main;
  else if (
    typeof site === "string" &&
    SITE_SLUG.test(site) &&
    Object.hasOwn(SITE_ORIGINS.apps, site)
  )
    origin = appSiteUrl(site);
  else return undefined;
  return `${origin}${path}${anchor ? `#${anchor}` : ""}`;
}

const openPageTool = {
  name: "open_page",
  title: "Open a Tomokichi Studio page",
  description:
    'Opens a page in the current tab, on this site or another Tomokichi site. site: "main" for tmkch.io (/products, /about, /journal, /support…; Japanese under /ja), an app slug from list_apps for that app\'s own site (/, /news, /ja…), or omit for this site. Use anchor with /products to jump to one app.',
  inputSchema: {
    type: "object",
    properties: {
      site: { type: "string", description: 'Optional. "main" or an app slug.' },
      path: { type: "string", description: "Page path such as /products or /ja/news." },
      anchor: { type: "string", description: "Optional fragment, e.g. an app slug on /products." },
    },
    required: ["path"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, openWorldHint: false },
  async execute(input: unknown): Promise<ToolResult> {
    const url = pageUrl(input, location.origin);
    if (!url) return failure("invalid_input");
    location.assign(url);
    return {
      content: [{ type: "text", text: JSON.stringify({ opened: url }) }],
      structuredContent: { opened: url },
    };
  },
};

let registered = false;

export function registerWebMcp(endpoint = MCP_ENDPOINT): void {
  if (registered) return;
  const context =
    (document as Document & { modelContext?: ModelContext }).modelContext ??
    (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (!context?.registerTool) return;
  registered = true;
  const lifecycle = new AbortController();
  const tools = [
    ...agentTools.map((tool) => ({
      ...tool,
      execute: (input: unknown) => callRemoteTool(endpoint, tool.name, input),
    })),
    openPageTool,
  ];
  for (const tool of tools) {
    try {
      void Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(() =>
        console.warn("WebMCP registration unavailable"),
      );
    } catch {
      console.warn("WebMCP registration unavailable");
    }
  }
  addEventListener("pagehide", () => {
    lifecycle.abort();
    for (const tool of tools) context.unregisterTool?.(tool.name);
    registered = false;
  });
  // A page restored from the back/forward cache never runs its scripts again.
  addEventListener("pageshow", (event) => {
    if (event.persisted) registerWebMcp(endpoint);
  });
}
