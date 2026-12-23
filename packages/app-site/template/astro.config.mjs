import { seoAssets } from "@tomokichi/app-site/seo-assets";
import { staticDelivery } from "@tomokichi/app-site/static-delivery";
import { appSiteUrl } from "@tomokichi/app-site/urls";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: appSiteUrl("__APP_SLUG__"),
  // Generates robots.txt, sitemap.xml and the cache headers from what this site
  // actually builds.
  integrations: [seoAssets(), staticDelivery()],
  redirects: {
    "/en": "/",
    "/en/[page]": "/[page]",
  },
});
