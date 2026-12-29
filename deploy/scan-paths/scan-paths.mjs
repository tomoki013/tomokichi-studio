/**
 * The shared WAF baseline: one custom rule, the same on every zone, that turns
 * away searches for leaked configuration before a Worker runs. The Free plan
 * allows five rules per zone.
 *
 * No regular expressions: the Free plan does not have them. `matches()` is the
 * same condition in JavaScript, so the rule can be tested against the paths
 * that the sites really serve.
 */

/**
 * `except`: names from EXACT that a zone publishes on purpose.
 * `verify`: read once after applying; the status each must still answer.
 *
 * zakkary.app's budget controller (zakkary, supabase/functions/budget-controller)
 * accepts this rule only as the last one, with this `ref` and `action`.
 */
export const ZONES = {
  "tmkch.io": {
    verify: {
      "https://tmkch.io/": 200,
      "https://api.tmkch.io/api/v1/health": 200,
      "https://mcp.tmkch.io/health": 200,
      "https://colorvia.tmkch.io/.well-known/apple-app-site-association": 200,
      "https://remeet.tmkch.io/.well-known/apple-app-site-association": 200,
      "https://admin.tmkch.io/": 302,
    },
  },
  "tomokichidiary.com": {
    verify: {
      "https://tomokichidiary.com/": 200,
      "https://api.tomokichidiary.com/health": 200,
      "https://mcp.tomokichidiary.com/health": 200,
      "https://mcp.tomokichidiary.com/.well-known/oauth-protected-resource/operator/mcp": 200,
      "https://admin.tomokichidiary.com/": 302,
    },
  },
  "zakkary.app": {
    // The public contract of api.zakkary.app.
    except: ["/openapi.json"],
    verify: {
      "https://zakkary.app/": 200,
      "https://api.zakkary.app/health": 200,
      "https://api.zakkary.app/openapi.json": 200,
      "https://admin.zakkary.app/": 200,
      "https://auth.zakkary.app/login": 200,
    },
  },
  "tomokichi.dev": { verify: { "https://tomokichi.dev/": 200 } },
  // Served by Vercel without Cloudflare's proxy: the rule covers only names
  // that are, or later become, proxied.
  "tabide.ai": { verify: {} },
  // No web records yet.
  "nobo.page": { verify: {} },
};

export const CONTAINS = ["/.", "/wp-", "/phpmyadmin"];
export const ENDS_WITH = [".php", ".sql", ".bak", ".pem", ".key", ".sqlite", ".tfstate"];
/** Names scanners ask every host for. Nothing here may ever be published. */
export const EXACT = [
  "/appsettings.json",
  "/config.js",
  "/config.json",
  "/docker-compose.yml",
  "/env.js",
  "/firebase-config.json",
  "/openapi.json",
  "/runtime-config.js",
];

const path = "lower(http.request.uri.path)";

const names = (except) => EXACT.filter((name) => !except.includes(name));

export function ruleFor(zone) {
  const { except = [] } = ZONES[zone];
  return {
    ref: "block_scan_paths",
    description: "Block searches for leaked configuration (tomokichi-studio deploy/scan-paths)",
    action: "block",
    enabled: true,
    expression: `(not ${path} contains "/.well-known/" and (${[
      ...CONTAINS.map((text) => `${path} contains "${text}"`),
      ...ENDS_WITH.map((text) => `ends_with(${path}, "${text}")`),
      `${path} in {${names(except)
        .map((text) => `"${text}"`)
        .join(" ")}}`,
    ].join(" or ")}))`,
  };
}

export function matches(pathname, except = []) {
  const value = pathname.toLowerCase();
  if (value.includes("/.well-known/")) return false;
  return (
    CONTAINS.some((text) => value.includes(text)) ||
    ENDS_WITH.some((text) => value.endsWith(text)) ||
    names(except).includes(value)
  );
}
