export type SiteLocale = string;

export const SITE_ORIGINS = {
  main: "https://tmkch.io",
  personal: "https://tomokichi.dev",
  github: "https://github.com/tomoki013",
  services: {
    /** The studio's public read-only MCP (apps/mcp), shared by every site's WebMCP. */
    mcp: {
      public: "https://mcp.tmkch.io",
    },
    supportApi: {
      public: "https://api.tmkch.io",
    },
  },
  apps: {
    remeet: {
      public: "https://remeet.tmkch.io",
    },
    tripory: {
      public: "https://tripory.tmkch.io",
    },
    colorvia: {
      public: "https://colorvia.tmkch.io",
    },
    yohaku: {
      public: "https://yohaku.tmkch.io",
    },
    "quiet-solitaire": {
      public: "https://solitaire.tmkch.io",
    },
    pictole: {
      public: "https://pictole.tmkch.io",
    },
  },
} as const;

const normalizePath = (path: string) => {
  if (!path || path === "/") return "";
  return path.startsWith("/") ? path : `/${path}`;
};

/**
 * tmkch.io currently has EN at the root and JA under /ja.
 * App brand sites may support more locales independently; unsupported locales
 * intentionally fall back to the English operator/support pages.
 */
export function mainSiteUrl(locale: SiteLocale, path = ""): string {
  const localePrefix = locale === "ja" ? "/ja" : "";
  return `${SITE_ORIGINS.main}${localePrefix}${normalizePath(path)}`;
}

export function supportUrl(app: string, locale: SiteLocale): string {
  const url = new URL(mainSiteUrl(locale, "/support"));
  url.searchParams.set("app", app);
  return url.toString();
}

export function appSiteUrl(app: string): string {
  return (
    SITE_ORIGINS.apps[app as keyof typeof SITE_ORIGINS.apps]?.public ?? `https://${app}.tmkch.io`
  );
}

/** Public URL to register in product metadata and future DNS configuration. */
export const SUPPORT_API_PUBLIC_URL = `${SITE_ORIGINS.services.supportApi.public}/api/v1/support`;

/** Canonical support endpoint served through the API custom domain. */
export const SUPPORT_API_URL = SUPPORT_API_PUBLIC_URL;
