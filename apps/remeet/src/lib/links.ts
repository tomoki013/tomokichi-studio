import { supportUrl } from "@tomokichi/app-site/urls";
import type { Locale } from "./locales";

export const APP_STORE_URL = "https://apps.apple.com/app/id6798387704";

export function supportHref(locale: Locale): string {
  return supportUrl("remeet", locale);
}
