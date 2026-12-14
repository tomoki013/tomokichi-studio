/**
 * The studio's public, read-only agent tools: names and input schemas only,
 * with no data, so browsers can load them for WebMCP (./webmcp.ts) without
 * the catalog in packages/agent.
 * The Remote MCP at mcp.tmkch.io and WebMCP on every site list exactly these.
 */

export interface AgentToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: true; openWorldHint: false };
}

export const AGENT_LOCALES = ["ja", "en"] as const;
export const JOURNAL_CATEGORIES = [
  "daily",
  "living",
  "city",
  "travel",
  "making",
  "thought",
  "experiment",
] as const;
export const APP_STATUSES = ["released", "developing", "concept"] as const;
export const LIST_LIMIT_MAX = 50;

const locale = {
  type: "string",
  enum: [...AGENT_LOCALES],
  default: "ja",
  description: "Language of the returned text. ja (default) or en.",
};
const appSlug = (description: string) => ({ type: "string", description });
const limit = {
  type: "integer",
  minimum: 1,
  maximum: LIST_LIMIT_MAX,
  default: 10,
  description: "How many to return.",
};
const readOnly = { readOnlyHint: true, openWorldHint: false } as const;

const objectSchema = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object",
  properties,
  ...(required.length ? { required } : {}),
  additionalProperties: false,
});

export const agentTools: AgentToolDefinition[] = [
  {
    name: "list_apps",
    title: "List Tomokichi Studio apps",
    description:
      "Lists the apps Tomokichi Studio makes, in the order of the Products page on tmkch.io, with each app's own site (*.tmkch.io). Status: released (downloadable), developing, or concept (not built yet).",
    inputSchema: objectSchema({
      status: {
        type: "string",
        enum: [...APP_STATUSES],
        description: "Only apps with this status.",
      },
      locale,
    }),
    annotations: readOnly,
  },
  {
    name: "get_app",
    title: "Get one Tomokichi Studio app",
    description:
      "Returns what the studio publishes about one app: description, why it was made, highlights, price, requirements, privacy, support link, the latest news from its own site, and journal entries about it. Use a slug from list_apps.",
    inputSchema: objectSchema({ slug: appSlug("App slug, for example yohaku."), locale }, ["slug"]),
    annotations: readOnly,
  },
  {
    name: "list_news",
    title: "List news across the app sites",
    description:
      "Lists news posts from every app's own site (releases, updates, notices), newest first. Filter by app slug.",
    inputSchema: objectSchema({ app: appSlug("Only news from this app."), limit, locale }),
    annotations: readOnly,
  },
  {
    name: "get_news",
    title: "Read one news post",
    description: "Returns the full text of one news post. Use app and id from list_news.",
    inputSchema: objectSchema(
      {
        app: appSlug("App slug from list_news."),
        id: { type: "string", description: "Post id from list_news." },
        locale,
      },
      ["app", "id"],
    ),
    annotations: readOnly,
  },
  {
    name: "list_journal_entries",
    title: "List Tomokichi Studio journal entries",
    description:
      "Lists published entries of the studio journal on tmkch.io, newest first, with summary and URL. Filter by category or by an app slug the entry is about.",
    inputSchema: objectSchema({
      category: {
        type: "string",
        enum: [...JOURNAL_CATEGORIES],
        description: "Only entries in this category.",
      },
      product: appSlug("Only entries about this app."),
      limit,
      locale,
    }),
    annotations: readOnly,
  },
];
