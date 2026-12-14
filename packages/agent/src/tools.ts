import { AGENT_LOCALES, APP_STATUSES, LIST_LIMIT_MAX } from "@tomokichi/app-site/agent-tools";
import { appDetail, getNews, listApps, listJournal, listNews } from "./catalog";
import { type AgentData, type AgentLocale, JOURNAL_CATEGORIES } from "./types";

export type ToolOutcome =
  | { ok: true; output: Record<string, unknown> }
  | { ok: false; error: { code: string; message: string } };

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

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

function slug(value: unknown, name: string): string;
function slug(value: unknown, name: string, optional: true): string | undefined;
function slug(value: unknown, name: string, optional = false): string | undefined {
  if (value === undefined && optional) return undefined;
  if (typeof value === "string" && SLUG.test(value)) return value;
  throw new InvalidInput(`${name} must be a slug such as yohaku.`);
}

function limitValue(value: unknown): number {
  if (value === undefined) return 10;
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= LIST_LIMIT_MAX)
    return value;
  throw new InvalidInput(`limit must be an integer from 1 to ${LIST_LIMIT_MAX}.`);
}

const localeValue = (value: unknown): AgentLocale => oneOf(value, AGENT_LOCALES, "locale") ?? "ja";

const notFound = (message: string): ToolOutcome => ({
  ok: false,
  error: { code: "not_found", message },
});

export async function invokeTool(
  name: string,
  input: unknown,
  data: AgentData,
): Promise<ToolOutcome> {
  try {
    switch (name) {
      case "list_apps": {
        const args = readInput(input, ["status", "locale"]);
        const status = oneOf(args.status, APP_STATUSES, "status");
        return {
          ok: true,
          output: { apps: listApps(data.apps, { locale: localeValue(args.locale), status }) },
        };
      }
      case "get_app": {
        const args = readInput(input, ["slug", "locale"]);
        const appSlug = slug(args.slug, "slug");
        const locale = localeValue(args.locale);
        const app = data.apps.find((item) => item.slug === appSlug);
        if (!app) return notFound(`No app with slug ${appSlug}. Use list_apps for slugs.`);
        // The journal lives on tmkch.io; an app is still worth answering without it.
        const journal = await data.journal().catch(() => []);
        const detail = appDetail(app, locale, { news: data.news, journal });
        return { ok: true, output: { app: detail } };
      }
      case "list_news": {
        const args = readInput(input, ["app", "limit", "locale"]);
        const news = listNews(data.apps, data.news, {
          locale: localeValue(args.locale),
          app: slug(args.app, "app", true),
          limit: limitValue(args.limit),
        });
        return { ok: true, output: { news } };
      }
      case "get_news": {
        const args = readInput(input, ["app", "id", "locale"]);
        const app = slug(args.app, "app");
        const id = slug(args.id, "id");
        const post = getNews(data.apps, data.news, { locale: localeValue(args.locale), app, id });
        if (!post) return notFound(`No news post ${id} for ${app}. Use list_news.`);
        return { ok: true, output: { post } };
      }
      case "list_journal_entries": {
        const args = readInput(input, ["category", "product", "limit", "locale"]);
        const entries = listJournal(await data.journal(), {
          locale: localeValue(args.locale),
          category: oneOf(args.category, JOURNAL_CATEGORIES, "category"),
          product: slug(args.product, "product", true),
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
