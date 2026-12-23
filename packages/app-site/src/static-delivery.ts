import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

/**
 * Lets a site be served as static assets only, with no Worker in front of it.
 *
 * A Worker entrypoint costs one invocation of the account-wide daily quota per
 * request, 404s included: with an entrypoint present, Cloudflare runs it for
 * every path that matches no file, whatever `runWorkerFirst` says. So the site
 * has no entrypoint, and what `asset-cache-worker` used to decide per request
 * is written into the build output instead: `_headers`, `_redirects` and the
 * Apple app association file.
 */

const LONG_CACHE = "public, max-age=31536000, immutable";
const HTML_CACHE = "public, max-age=300, must-revalidate";
const SHORT_CACHE = "public, max-age=3600, must-revalidate";

/** Cloudflare ignores or rejects a `_headers` file beyond this many rules. */
const MAX_HEADER_RULES = 100;

export const AASA_PATHS = [
  "/.well-known/apple-app-site-association",
  "/apple-app-site-association",
];

export interface AppLinks {
  /** `<Apple Team ID>.<bundle identifier>` of every app that opens the links. */
  appIDs: string[];
  /** Paths the app opens. Keep narrow; ordinary pages stay on the web. */
  paths: string[];
  /** Where `/open` sends a browser when the app is not installed. */
  appStoreUrl: string;
}

/** The association file, byte for byte what `asset-cache-worker` serves. */
export function associationFile({ appIDs, paths }: AppLinks): string {
  const components = paths.map((path) => ({
    "/": path,
    comment: "Open this app link in the installed app",
  }));
  return JSON.stringify({ applinks: { details: [{ appIDs, components }] } });
}

export function redirectsFile({ appStoreUrl }: AppLinks): string {
  if (new URL(appStoreUrl).protocol !== "https:") {
    throw new Error("appStoreUrl must be an https URL.");
  }
  return `/open ${appStoreUrl} 302\n/open/ ${appStoreUrl} 302\n`;
}

/**
 * `_headers` for the given build output (site-absolute paths, `/a/b.png`).
 *
 * Cloudflare applies these rules to 404 responses as well. A `/_astro/*` rule
 * with a year-long lifetime would therefore let a browser that asks for a new
 * file during a deploy, and is told 404 by the old version, remember that for
 * a year. Only files that exist get the long lifetime, by name; the resized
 * variants of one image share a rule on its content hash. Every broader
 * wildcard stays short-lived.
 */
export function headersFile(files: string[], appLinks?: AppLinks): string {
  const topDirectory = (file: string) => file.match(/^\/([^/]+)\//)?.[1];
  const pageDirectories = new Set(
    files.filter((file) => file.endsWith(".html")).map((file) => topDirectory(file)),
  );

  const rules = new Map<string, string[]>();
  // Rules that match the same request are joined with a comma, so each one
  // drops whatever an earlier one set.
  const cache = (value: string) => ["! Cache-Control", `Cache-Control: ${value}`];

  rules.set("/", cache(HTML_CACHE));
  rules.set("/*/", cache(HTML_CACHE));

  for (const file of files) {
    if (file.endsWith(".html")) continue;
    const directory = topDirectory(file);
    if (directory === "_astro") {
      // `name.<8-character content hash>_<variant>.webp`
      rules.set(file.replace(/(\.[\w-]{8}_)[\w-]+\.\w+$/, "$1*"), cache(LONG_CACHE));
    } else if (directory && !pageDirectories.has(directory)) {
      rules.set(`/${directory}/*`, cache(SHORT_CACHE));
    } else {
      rules.set(file, cache(SHORT_CACHE));
    }
  }

  if (appLinks) {
    for (const path of AASA_PATHS) {
      rules.set(path, ["! Content-Type", "Content-Type: application/json", ...cache(SHORT_CACHE)]);
    }
  }

  // Previews are live, crawlable copies of the site. Production is never
  // served from workers.dev, so this cannot hide the real one.
  rules.set("https://:worker.:account.workers.dev/*", ["X-Robots-Tag: noindex, nofollow"]);

  if (rules.size > MAX_HEADER_RULES) {
    throw new Error(`_headers needs ${rules.size} rules; Cloudflare allows ${MAX_HEADER_RULES}.`);
  }
  return [...rules].map(([path, lines]) => `${path}\n  ${lines.join("\n  ")}\n`).join("\n");
}

async function builtFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(root, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
    .sort();
}

/** Add after `seoAssets()`, so robots.txt and sitemap.xml are covered too. */
export function staticDelivery({ appLinks }: { appLinks?: AppLinks } = {}): AstroIntegration {
  return {
    name: "@tomokichi/app-site:static-delivery",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        await writeFile(join(root, "_headers"), headersFile(await builtFiles(root), appLinks));
        if (appLinks) {
          await writeFile(join(root, "_redirects"), redirectsFile(appLinks));
          for (const path of AASA_PATHS) {
            const target = join(root, path);
            await mkdir(join(target, ".."), { recursive: true });
            await writeFile(target, associationFile(appLinks));
          }
        }
        logger.info("_headers written; the site needs no Worker.");
      },
    },
  };
}
