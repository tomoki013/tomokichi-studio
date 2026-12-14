import { agentTools } from "../lib/agent/tools";

/**
 * WebMCP: offers the studio's read-only tools to an agent running in the
 * visitor's browser. Reads go through the same `/mcp` endpoint as remote
 * agents, without credentials, so both always answer the same way.
 * `open_page` is the only browser-side tool: it moves this tab within the site.
 */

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

async function callRemoteTool(name: string, input: unknown): Promise<ToolResult> {
  try {
    const response = await fetch("/mcp", {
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

/** Site paths an agent may open: pages, not files or other origins. */
const OPENABLE =
  /^\/(?:ja\/?)?(?:(?:products|about|journal|support|privacy|terms)(?:\/[a-z0-9-]+)?\/?)?$/;

export function pagePath(input: unknown): string | undefined {
  if (!input || typeof input !== "object") return undefined;
  const { path, anchor } = input as { path?: unknown; anchor?: unknown };
  if (typeof path !== "string" || !OPENABLE.test(path)) return undefined;
  if (anchor === undefined) return path;
  if (typeof anchor !== "string" || !/^[a-z0-9-]{1,64}$/.test(anchor)) return undefined;
  return `${path}#${anchor}`;
}

const openPageTool = {
  name: "open_page",
  title: "Open a Tomokichi Studio page",
  description:
    "Opens a page of this site in the current tab: /, /products, /about, /journal, /journal/<slug>, /support, /privacy, /terms, each also under /ja. Use anchor with /products to jump to one app, e.g. path /products and anchor remeet.",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Site path such as /products or /ja/journal." },
      anchor: { type: "string", description: "Optional app slug to scroll to on /products." },
    },
    required: ["path"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, openWorldHint: false },
  async execute(input: unknown): Promise<ToolResult> {
    const path = pagePath(input);
    if (!path) return failure("invalid_input");
    window.location.assign(path);
    return {
      content: [{ type: "text", text: JSON.stringify({ opened: path }) }],
      structuredContent: { opened: path },
    };
  },
};

export function registerWebMcp(): void {
  const context =
    (document as Document & { modelContext?: ModelContext }).modelContext ??
    (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (!context?.registerTool) return;
  const lifecycle = new AbortController();
  const tools = [
    ...agentTools.map((tool) => ({
      ...tool,
      execute: (input: unknown) => callRemoteTool(tool.name, input),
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
  });
}
