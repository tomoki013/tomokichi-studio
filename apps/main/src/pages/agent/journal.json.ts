import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import type { Locale } from "../../data/apps";
import type { JournalSummary } from "../../lib/agent/catalog";
import { entrySlug } from "../../lib/journal";

/**
 * Published journal entries for the MCP endpoint, written at build time.
 * Drafts never reach this file, so the Worker cannot leak them.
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
