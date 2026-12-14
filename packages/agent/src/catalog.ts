import { supportAppBrands } from "@tomokichi/app-site/apps";
import { canonicalUrl } from "@tomokichi/app-site/seo";
import { appSiteUrl, mainSiteUrl, supportUrl as supportPageUrl } from "@tomokichi/app-site/urls";
import type {
  AgentApp,
  AgentLocale,
  AgentNews,
  AgentNewsPost,
  AppStatus,
  JournalCategory,
  JournalSummary,
} from "./types";

/**
 * What agents may read about the studio, across tmkch.io and the app brand
 * sites: the same apps, news and journal the pages show, reshaped into plain
 * records with absolute URLs.
 *
 * Only fields that are already on a public page go out. Internal fields
 * (`iconClass`, `screen`, `accent`, `featured`, `order`) stay behind.
 */

export interface AppSummary {
  slug: string;
  name: string;
  status: AppStatus;
  tagline: string;
  concept: string;
  platform: string[];
  /** The app's card on the studio's Products page. */
  pageUrl: string;
  /** The app's own brand site, once it is published. */
  siteUrl?: string;
  /** Set only when the app can actually be downloaded. */
  appStoreUrl?: string;
}

export interface LinkItem {
  title: string;
  date: string;
  url: string;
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
  /** Latest posts on the app's brand site. */
  news: LinkItem[];
  /** Studio journal entries about the app. */
  journal: LinkItem[];
}

export interface NewsSummary {
  app: string;
  appName: string;
  id: string;
  date: string;
  badge: string;
  title: string;
  summary: string;
  url: string;
}

export interface NewsDetail extends NewsSummary {
  body: string[];
}

export interface JournalView extends JournalSummary {
  url: string;
}

/** Page URLs in the trailing-slash form every site canonicalises to. */
const mainPage = (locale: AgentLocale, path: string) => canonicalUrl(mainSiteUrl(locale, path));

export const productsUrl = (locale: AgentLocale, slug?: string) =>
  `${mainPage(locale, "/products")}${slug ? `#${slug}` : ""}`;

/** The support form, preselected for the app when the form offers it. */
export const supportUrl = (locale: AgentLocale, slug: string) =>
  supportPageUrl(supportAppBrands.some((brand) => brand.slug === slug) ? slug : "other", locale);

export const journalUrl = (locale: AgentLocale, slug: string) =>
  mainPage(locale, `/journal/${slug}`);

export const newsUrl = (app: string, locale: AgentLocale, id: string) =>
  canonicalUrl(appSiteUrl(app), `${locale === "ja" ? "/ja" : ""}/news/${id}`);

const byOrder = (apps: readonly AgentApp[]) => [...apps].sort((a, b) => a.order - b.order);

export function appSummary(app: AgentApp, locale: AgentLocale): AppSummary {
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

export function listApps(
  apps: readonly AgentApp[],
  options: { locale: AgentLocale; status?: AppStatus },
): AppSummary[] {
  return byOrder(apps)
    .filter((app) => !options.status || app.status === options.status)
    .map((app) => appSummary(app, options.locale));
}

export function appDetail(
  app: AgentApp,
  locale: AgentLocale,
  sources: { news: AgentNews; journal: readonly JournalSummary[] },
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
    news: listNews([app], sources.news, { locale, app: app.slug, limit: 5 }).map((post) => ({
      title: post.title,
      date: post.date,
      url: post.url,
    })),
    journal: listJournal(sources.journal, { locale, product: app.slug, limit: 50 }).map(
      (entry) => ({ title: entry.title, date: entry.date, url: entry.url }),
    ),
  };
}

function newsSummary(app: AgentApp, post: AgentNewsPost, locale: AgentLocale): NewsSummary {
  return {
    app: app.slug,
    appName: app.name,
    id: post.id,
    date: post.datetime,
    badge: post.badge,
    title: post.title,
    summary: post.summary,
    url: newsUrl(app.slug, locale, post.id),
  };
}

/** News from every brand site, newest first. */
export function listNews(
  apps: readonly AgentApp[],
  news: AgentNews,
  options: { locale: AgentLocale; app?: string; limit: number },
): NewsSummary[] {
  return byOrder(apps)
    .filter((app) => !options.app || app.slug === options.app)
    .flatMap((app) => (news[app.slug]?.[options.locale] ?? []).map((post) => ({ app, post })))
    .sort((a, b) => b.post.datetime.localeCompare(a.post.datetime) || a.app.order - b.app.order)
    .slice(0, options.limit)
    .map(({ app, post }) => newsSummary(app, post, options.locale));
}

export function getNews(
  apps: readonly AgentApp[],
  news: AgentNews,
  options: { locale: AgentLocale; app: string; id: string },
): NewsDetail | undefined {
  const app = apps.find((item) => item.slug === options.app);
  const post = news[options.app]?.[options.locale]?.find((item) => item.id === options.id);
  if (!app || !post) return undefined;
  return { ...newsSummary(app, post, options.locale), body: [...post.body] };
}

const sortJournal = (journal: readonly JournalSummary[]) =>
  [...journal].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

export function listJournal(
  journal: readonly JournalSummary[],
  options: { locale: AgentLocale; category?: JournalCategory; product?: string; limit: number },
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
