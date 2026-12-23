import tailwindcss from "@tailwindcss/vite";
import { seoAssets } from "@tomokichi/app-site/seo-assets";
import { staticDelivery } from "@tomokichi/app-site/static-delivery";
import { appSiteUrl, supportUrl } from "@tomokichi/app-site/urls";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: appSiteUrl("colorvia"),
  integrations: [
    seoAssets(),
    staticDelivery({
      appLinks: {
        appIDs: ["7GU925RQ99.io.tmkch.colorvia"],
        paths: ["/open"],
        appStoreUrl: "https://apps.apple.com/app/id6798378768",
      },
    }),
  ],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "viewport",
  },
  redirects: {
    "/en": "/",
    "/en/[page]": "/[page]",
    "/contact": supportUrl("colorvia", "en"),
    "/ja/contact": supportUrl("colorvia", "ja"),
  },
  vite: { plugins: [tailwindcss()] },
});
