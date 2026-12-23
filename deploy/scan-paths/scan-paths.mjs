/**
 * The WAF custom rule that turns away searches for leaked configuration before
 * a Worker runs. One rule per zone; the Free plan allows five.
 *
 * No regular expressions: the Free plan does not have them. `matches()` is the
 * same condition in JavaScript, so the rule can be tested against the paths
 * that the sites really serve.
 */
export const ZONES = ["tmkch.io", "tomokichidiary.com"];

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

export const rule = {
  ref: "block_scan_paths",
  description: "Block searches for leaked configuration (tomokichi-studio deploy/scan-paths)",
  action: "block",
  enabled: true,
  expression: `(not ${path} contains "/.well-known/" and (${[
    ...CONTAINS.map((text) => `${path} contains "${text}"`),
    ...ENDS_WITH.map((text) => `ends_with(${path}, "${text}")`),
    `${path} in {${EXACT.map((text) => `"${text}"`).join(" ")}}`,
  ].join(" or ")}))`,
};

export function matches(pathname) {
  const value = pathname.toLowerCase();
  if (value.includes("/.well-known/")) return false;
  return (
    CONTAINS.some((text) => value.includes(text)) ||
    ENDS_WITH.some((text) => value.endsWith(text)) ||
    EXACT.includes(value)
  );
}

if (import.meta.main) console.log(JSON.stringify(rule, null, 2));
