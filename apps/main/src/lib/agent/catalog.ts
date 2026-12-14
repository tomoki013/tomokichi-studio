import { supportAppBrands } from "@tomokichi/app-site/apps";
import { canonicalUrl } from "@tomokichi/app-site/seo";
import { mainSiteUrl, supportUrl as supportPageUrl } from "@tomokichi/app-site/urls";
import type { AppItem, AppStatus, Locale } from "../../data/apps";

/**
 * What agents may read about the studio: the same apps and journal the pages
 * show, reshaped into plain records with absolute URLs.
 *
 * Only fields that are already on a public page go out. Internal fields
 * (`iconClass`, `screen`, `accent`, `featured`, `order`) stay behind.
 */

export const AGENT_LOCALES = ["ja", "en"] as const satisfies readonly Locale[];
export const APP_STATUSES = [
  "released",
  "developing",
  "concept",
] as const satisfies readonly AppStatus[];
export const JOURNAL_CATEGORIES = [
  "daily",
  "living",
  "city",
  "travel",
  "making",
  "thought",
  "experiment",
] as const;

export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number];

/** One published journal entry, as written into `/agent/journal.json` at build. */
export interface JournalSummary {
  slug: string;
  locale: Locale;
  title: string;
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  updated?: string;
  category: JournalCategory;
  summary: string;
  products: string[];
}

export interface AppSummary {
  slug: string;
  name: string;
  status: AppStatus;
  tagline: string;
  concept: string;
  platform: string[];
  /** The app's card on the studio's Products page. */
  pageUrl: string;
  /** The app's own site, once it is published. */
  siteUrl?: string;
  /** Set only when the app can actually be downloaded. */
  appStoreUrl?: string;
}

export interface AppDetailView extends AppSummary {
  description: string;
  origin: string;
  highlights?: string[];
  pricing?: string;
  requirements?: string;
  privacy?: string;
  languages?: string;
  supportUrl: string;
  journal: JournalLink[];
}

export interface JournalLink {
  title: string;
  date: string;
  url: string;
}

export interface JournalView extends JournalSummary {
  url: string;
}

/** Page URLs in the trailing-slash form the site canonicalises to. */
const pageUrl = (locale: Locale, path: string) => canonicalUrl(mainSiteUrl(locale, path));

export const productsUrl = (locale: Locale, slug?: string) =>
  `${pageUrl(locale, "/products")}${slug ? `#${slug}` : ""}`;

/** The support form, preselected for the app when the form offers it. */
export const supportUrl = (locale: Locale, slug: string) =>
  supportPageUrl(supportAppBrands.some((brand) => brand.slug === slug) ? slug : "other", locale);

export const journalUrl = (locale: Locale, slug: string) => pageUrl(locale, `/journal/${slug}`);

export function appSummary(app: AppItem, locale: Locale): AppSummary {
  return {
    slug: app.slug,
    name: app.name,
    status: app.status,
    tagline: app.tagline[locale],
    concept: app.concept[locale],
    platform: [...app.platform],
    pageUrl: productsUrl(locale, app.slug),
    ...(app.url ? { siteUrl: app.url } : {}),
    ...(app.appStoreUrl ? { appStoreUrl: app.appStoreUrl } : {}),
  };
}

export function appDetail(
  app: AppItem,
  locale: Locale,
  journal: readonly JournalSummary[],
): AppDetailView {
  const detail = app.detail;
  return {
    ...appSummary(app, locale),
    description: app.description[locale],
    origin: app.origin[locale],
    ...(detail
      ? {
          highlights: [...detail.highlights[locale]],
          pricing: detail.pricing[locale],
          requirements: detail.requirements[locale],
          privacy: detail.privacy[locale],
          ...(detail.languages ? { languages: detail.languages[locale] } : {}),
        }
      : {}),
    supportUrl: supportUrl(locale, app.slug),
    journal: sortJournal(journal)
      .filter((entry) => entry.locale === locale && entry.products.includes(app.slug))
      .map((entry) => ({
        title: entry.title,
        date: entry.date,
        url: journalUrl(locale, entry.slug),
      })),
  };
}

export function listApps(
  apps: readonly AppItem[],
  options: { locale: Locale; status?: AppStatus },
): AppSummary[] {
  return [...apps]
    .sort((a, b) => a.order - b.order)
    .filter((app) => !options.status || app.status === options.status)
    .map((app) => appSummary(app, options.locale));
}

const sortJournal = (journal: readonly JournalSummary[]) =>
  [...journal].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

export function listJournal(
  journal: readonly JournalSummary[],
  options: { locale: Locale; category?: JournalCategory; product?: string; limit: number },
): JournalView[] {
  return sortJournal(journal)
    .filter(
      (entry) =>
        entry.locale === options.locale &&
        (!options.category || entry.category === options.category) &&
        (!options.product || entry.products.includes(options.product)),
    )
    .slice(0, options.limit)
    .map((entry) => ({
      ...entry,
      products: [...entry.products],
      url: journalUrl(entry.locale, entry.slug),
    }));
}
