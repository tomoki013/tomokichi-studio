import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { matches, ruleFor, ZONES } from "./scan-paths.mjs";

test("blocks what scanners ask for", () => {
  for (const path of [
    "/.env",
    "/.ENV.production",
    "/app/.git/config",
    "/.aws/credentials",
    "/wp-login.php",
    "/wp-admin/",
    "/xmlrpc.php",
    "/phpMyAdmin/",
    "/backup.sql",
    "/config.json",
  ])
    assert.ok(matches(path), path);
});

test("lets through apps, monitors, webhooks, MCP and well-known files", () => {
  for (const path of [
    "/",
    "/health",
    "/api/v1/health",
    "/internal/status-probe",
    "/webhooks/resend",
    "/mcp",
    "/operator/oauth/token",
    "/.well-known/apple-app-site-association",
    "/.well-known/oauth-protected-resource/operator/mcp",
    "/operator/.well-known/openid-configuration",
    "/apple-app-site-association",
    "/remeet/v1/moderation/manifest.json",
    "/agent/journal.json",
    "/robots.txt",
    "/cdn-cgi/access/callback",
  ])
    assert.ok(!matches(path), path);
});

test("matches no file of any built site", () => {
  const apps = fileURLToPath(new URL("../../apps/", import.meta.url));
  for (const app of readdirSync(apps)) {
    const dist = join(apps, app, "dist");
    if (!existsSync(dist)) continue;
    for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || entry.name.startsWith("_")) continue;
      const path = `/${relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/")}`;
      assert.ok(!matches(path), `${app}${path}`);
    }
  }
});

test("every zone gets the same rule but for its exceptions, within Cloudflare's 4,096 characters", () => {
  const { expression: shared, ...rest } = ruleFor("tmkch.io");
  for (const [zone, { except = [] }] of Object.entries(ZONES)) {
    const { expression, ...others } = ruleFor(zone);
    const expected = except.reduce((text, name) => {
      assert.ok(text.includes(`"${name}"`), `${zone} ${name}`);
      return text.replace(`"${name}" `, "");
    }, shared);
    assert.equal(expression, expected, zone);
    assert.deepEqual(others, rest);
    assert.ok(expression.length < 4096);
  }
});

test("only zakkary.app has an exception, for its published contract", () => {
  const exceptions = Object.entries(ZONES).filter(([, { except }]) => except?.length);
  assert.deepEqual(
    exceptions.map(([zone, { except }]) => [zone, except]),
    [["zakkary.app", ["/openapi.json"]]],
  );
});

test("an exception lets one published name through and nothing else", () => {
  assert.ok(!matches("/openapi.json", ["/openapi.json"]));
  assert.ok(matches("/config.json", ["/openapi.json"]));
});

test("no address used for verification is one the rule blocks", () => {
  for (const { verify, except } of Object.values(ZONES))
    for (const url of Object.keys(verify)) assert.ok(!matches(new URL(url).pathname, except), url);
});
