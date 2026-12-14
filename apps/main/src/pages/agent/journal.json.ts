import { getCollection } from "astro:content";
import type { JournalSummary } from "@tomokichi/agent/types";
import type { APIRoute } from "astro";
import type { Locale } from "../../data/apps";
import { entrySlug } from "../../lib/journal";

/**
 * Published journal entries for the studio MCP (apps/mcp reads this through
 * a service binding), written at build time. Drafts never reach this file.
 */
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export const GET: APIRoute = async () => {
  const entries = await getCollection("journal", (entry) => !entry.data.draft);
  const journal: JournalSummary[] = entries.map((entry) => ({
    slug: entrySlug(entry),
    locale: entry.id.split("/")[0] as Locale,
    title: entry.data.title,
    date: isoDate(entry.data.date),
    ...(entry.data.updated ? { updated: isoDate(entry.data.updated) } : {}),
    category: entry.data.category,
    summary: entry.data.summary,
    products: entry.data.products,
  }));
  return new Response(JSON.stringify({ journal }), {
    headers: { "Content-Type": "application/json" },
  });
};
