import type { AppItem, AppStatus, Locale } from "../../data/apps";
import {
  AGENT_LOCALES,
  APP_STATUSES,
  appDetail,
  JOURNAL_CATEGORIES,
  type JournalCategory,
  type JournalSummary,
  listApps,
  listJournal,
} from "./catalog";

/**
 * The studio's public, read-only agent tools. The Remote MCP (`/mcp`) and the
 * WebMCP registration in the browser both list exactly these.
 */

export interface AgentToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: true; openWorldHint: false };
}

export interface AgentData {
  apps: readonly AppItem[];
  journal: () => Promise<readonly JournalSummary[]>;
}

export type ToolOutcome =
  | { ok: true; output: Record<string, unknown> }
  | { ok: false; error: { code: string; message: string } };

const JOURNAL_LIMIT_MAX = 50;

const localeProperty = {
  type: "string",
  enum: [...AGENT_LOCALES],
  default: "ja",
  description: "Language of the returned text. ja (default) or en.",
};

const readOnly = { readOnlyHint: true, openWorldHint: false } as const;

export const agentTools: AgentToolDefinition[] = [
  {
    name: "list_apps",
    title: "List Tomokichi Studio apps",
    description:
      "Lists the apps Tomokichi Studio makes, in the order of the Products page. Each app has a status: released (downloadable), developing, or concept (not built yet).",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: [...APP_STATUSES],
          description: "Only apps with this status.",
        },
        locale: localeProperty,
      },
      additionalProperties: false,
    },
    annotations: readOnly,
  },
  {
    name: "get_app",
    title: "Get one Tomokichi Studio app",
    description:
      "Returns what the studio publishes about one app: description, why it was made, highlights, price, requirements, privacy, links, and journal entries about it. Use a slug from list_apps.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", description: "App slug, for example remeet." },
        locale: localeProperty,
      },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: readOnly,
  },
  {
    name: "list_journal_entries",
    title: "List Tomokichi Studio journal entries",
    description:
      "Lists published journal entries, newest first, with summary and URL. Filter by category or by an app slug the entry is about.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: [...JOURNAL_CATEGORIES],
          description: "Only entries in this category.",
        },
        product: { type: "string", description: "Only entries about this app slug." },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: JOURNAL_LIMIT_MAX,
          default: 10,
          description: "How many entries to return.",
        },
        locale: localeProperty,
      },
      additionalProperties: false,
    },
    annotations: readOnly,
  },
];

class InvalidInput extends Error {}

function readInput(input: unknown, allowed: string[]): Record<string, unknown> {
  if (input === undefined || input === null) return {};
  if (typeof input !== "object" || Array.isArray(input))
    throw new InvalidInput("Arguments must be an object.");
  const record = input as Record<string, unknown>;
  const unknown = Object.keys(record).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) throw new InvalidInput(`Unknown argument: ${unknown.join(", ")}.`);
  return record;
}

function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
  name: string,
): T | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string" && (options as readonly string[]).includes(value))
    return value as T;
  throw new InvalidInput(`${name} must be one of: ${options.join(", ")}.`);
}

function slugValue(value: unknown, name: string, required: boolean): string | undefined {
  if (value === undefined && !required) return undefined;
  if (typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value)) return value;
  throw new InvalidInput(`${name} must be an app slug such as remeet.`);
}

function limitValue(value: unknown): number {
  if (value === undefined) return 10;
  if (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= JOURNAL_LIMIT_MAX
  )
    return value;
  throw new InvalidInput(`limit must be an integer from 1 to ${JOURNAL_LIMIT_MAX}.`);
}

const localeValue = (value: unknown): Locale => oneOf(value, AGENT_LOCALES, "locale") ?? "ja";

export async function invokeTool(
  name: string,
  input: unknown,
  data: AgentData,
): Promise<ToolOutcome> {
  try {
    switch (name) {
      case "list_apps": {
        const args = readInput(input, ["status", "locale"]);
        const status = oneOf<AppStatus>(args.status, APP_STATUSES, "status");
        const apps = listApps(data.apps, { locale: localeValue(args.locale), status });
        return { ok: true, output: { apps } };
      }
      case "get_app": {
        const args = readInput(input, ["slug", "locale"]);
        const slug = slugValue(args.slug, "slug", true);
        const locale = localeValue(args.locale);
        const app = data.apps.find((item) => item.slug === slug);
        if (!app)
          return {
            ok: false,
            error: {
              code: "not_found",
              message: `No app with slug ${slug}. Use list_apps for slugs.`,
            },
          };
        return { ok: true, output: { app: appDetail(app, locale, await data.journal()) } };
      }
      case "list_journal_entries": {
        const args = readInput(input, ["category", "product", "limit", "locale"]);
        const category = oneOf<JournalCategory>(args.category, JOURNAL_CATEGORIES, "category");
        const product = slugValue(args.product, "product", false);
        const entries = listJournal(await data.journal(), {
          locale: localeValue(args.locale),
          category,
          product,
          limit: limitValue(args.limit),
        });
        return { ok: true, output: { entries } };
      }
      default:
        return { ok: false, error: { code: "unknown_tool", message: `Unknown tool: ${name}.` } };
    }
  } catch (error) {
    if (error instanceof InvalidInput)
      return { ok: false, error: { code: "invalid_input", message: error.message } };
    return {
      ok: false,
      error: { code: "unavailable", message: "Studio information is unavailable." },
    };
  }
}
