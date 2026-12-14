import { JOURNAL_CATEGORIES } from "@tomokichi/app-site/agent-tools";

/**
 * The shapes the agent layer reads. They are structural on purpose: the main
 * site's `AppItem` and the brand sites' `NewsPost` satisfy them as they are,
 * so this package never imports an app.
 */

export type AgentLocale = "ja" | "en";
export type Localized = Record<AgentLocale, string>;
export type AppStatus = "released" | "developing" | "concept";

export interface AgentApp {
  slug: string;
  name: string;
  tagline: Localized;
  description: Localized;
  concept: Localized;
  origin: Localized;
  status: AppStatus;
  platform: string[];
  detail?: {
    highlights: Record<AgentLocale, string[]>;
    pricing: Localized;
    requirements: Localized;
    privacy: Localized;
    languages?: Localized;
  };
  url?: string;
  appStoreUrl?: string;
  order: number;
}

/** A brand site's news post, as in `@tomokichi/app-site/news`. */
export interface AgentNewsPost {
  id: string;
  /** ISO date, `YYYY-MM-DD`. */
  datetime: string;
  badge: string;
  title: string;
  summary: string;
  body: string[];
}

/** Each brand site's news, by app slug, in both languages. */
export type AgentNews = Record<string, Record<AgentLocale, readonly AgentNewsPost[]>>;

export { JOURNAL_CATEGORIES };

export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number];

/** One published journal entry, as tmkch.io writes it to `/agent/journal.json`. */
export interface JournalSummary {
  slug: string;
  locale: AgentLocale;
  title: string;
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  updated?: string;
  category: JournalCategory;
  summary: string;
  products: string[];
}

export interface AgentData {
  apps: readonly AgentApp[];
  news: AgentNews;
  journal: () => Promise<readonly JournalSummary[]>;
}
