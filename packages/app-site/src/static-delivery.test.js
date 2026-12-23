import assert from "node:assert/strict";
import test from "node:test";

import worker from "./asset-cache-worker.js";
import { AASA_PATHS, associationFile, headersFile, redirectsFile } from "./static-delivery.ts";

const appLinks = {
  appIDs: ["TEAM123456.io.example.app"],
  paths: ["/open"],
  appStoreUrl: "https://apps.apple.com/app/id123456789",
};

const rulesOf = (text) =>
  new Map(
    text
      .trim()
      .split("\n\n")
      .map((block) => {
        const [path, ...lines] = block.split("\n");
        return [path, lines.map((line) => line.trim())];
      }),
  );

test("the association file is identical to what the Worker serves", async () => {
  const env = { APPLE_APP_ID: appLinks.appIDs[0], UNIVERSAL_LINK_PATHS: '["/open"]' };
  for (const path of AASA_PATHS) {
    const served = await worker.fetch(new Request(`https://example.com${path}`), env);
    assert.equal(associationFile(appLinks), await served.text());
    const rule = rulesOf(headersFile([], appLinks)).get(path);
    assert.ok(rule.includes(`Content-Type: ${served.headers.get("Content-Type")}`));
    assert.ok(rule.includes(`Cache-Control: ${served.headers.get("Cache-Control")}`));
  }
});

test("/open keeps its App Store redirect, with and without a trailing slash", () => {
  assert.equal(
    redirectsFile(appLinks),
    "/open https://apps.apple.com/app/id123456789 302\n" +
      "/open/ https://apps.apple.com/app/id123456789 302\n",
  );
  assert.throws(() => redirectsFile({ ...appLinks, appStoreUrl: "http://example.com" }));
});

test("only existing hashed files are cached for a year, never a wildcard", () => {
  const rules = rulesOf(
    headersFile(["/_astro/a.B1.js", "/assets/icon.png", "/index.html", "/ja/index.html"]),
  );
  const long = [...rules].filter(([, lines]) => lines.some((line) => line.includes("immutable")));
  assert.deepEqual(
    long.map(([path]) => path),
    ["/_astro/a.B1.js"],
  );
  assert.ok(
    rules.get("/assets/*").includes("Cache-Control: public, max-age=3600, must-revalidate"),
  );
});

test("resized variants of one image share a rule on its content hash", () => {
  const rules = rulesOf(
    headersFile([
      "/_astro/en-home.DBwlG_0D_2wBygR.webp",
      "/_astro/en-home.DBwlG_0D_WXllJ.webp",
      "/_astro/Layout.astro_astro_type_script_index_0_lang.srd6aFIg.js",
    ]),
  );
  assert.deepEqual(
    [...rules.keys()].filter((path) => path.startsWith("/_astro/")),
    [
      "/_astro/en-home.DBwlG_0D_*",
      "/_astro/Layout.astro_astro_type_script_index_0_lang.srd6aFIg.js",
    ],
  );
});

test("a file beside pages gets its own rule instead of one for the directory", () => {
  const rules = rulesOf(headersFile(["/news/index.html", "/news/feed.xml", "/robots.txt"]));
  assert.ok(rules.has("/news/feed.xml"));
  assert.ok(rules.has("/robots.txt"));
  assert.ok(!rules.has("/news/*"));
});

test("workers.dev copies stay out of search", () => {
  assert.deepEqual(rulesOf(headersFile([])).get("https://:worker.:account.workers.dev/*"), [
    "X-Robots-Tag: noindex, nofollow",
  ]);
});

test("fails the build rather than exceed Cloudflare's rule limit", () => {
  const files = Array.from({ length: 101 }, (_, index) => `/_astro/${index}.js`);
  assert.throws(() => headersFile(files), /allows 100/);
});
