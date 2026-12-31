#!/usr/bin/env node
// Runs moderation-platform with Tomokichi's production configuration.
//
//   node deploy/moderation/run.mjs check      cf deploy --dry-run
//   node deploy/moderation/run.mjs migrate    D1 migrations
//   node deploy/moderation/run.mjs deploy
//
// release.json pins the commit. It is cloned into .cache/moderation-platform/<commit>
// once and reused. The repository is private: git needs access to it.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const REMOTE = "https://github.com/tomoki013/moderation-platform.git";
const read = (name) => JSON.parse(readFileSync(join(here, name), "utf8"));
const { commit } = read("release.json");
if (!/^[0-9a-f]{40}$/.test(commit)) {
  console.error("release.json must pin a full commit.");
  process.exit(1);
}

const D1 = "da7ec07f-7462-4a2b-9eaa-78963c1c7409";
// None of these are secrets. The one secret, DATA_KEYS, is set by secrets.sh.
const env = {
  ...process.env,
  MODERATION_WORKER_NAME: "moderation-core",
  MODERATION_D1_NAME: "moderation-core",
  MODERATION_D1_ID: D1,
  MODERATION_BUCKET: "moderation-evidence",
  MODERATION_PROJECTS: JSON.stringify(read("projects.json")),
  // Remeet carries its decisions out itself, on a signature made on the operator's Mac.
  MODERATION_ADAPTERS: JSON.stringify({ REMEET_ADAPTER: "tomokichi-api#RemeetModeration" }),
  MODERATION_TICKETS_WORKER: "ticket-core",
  MODERATION_HUB_WORKER: "tomokichi-notification",
  MODERATION_MAIL_WORKER: "inquiry-core",
  // Read by tomokichi-status. A release without this setting ignores it.
  MODERATION_METRICS_DATASET: "tomokichi_app_signals",
};

function run(cwd, bin, args) {
  const result = spawnSync(bin, args, { cwd, stdio: "inherit", env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// biome-ignore lint/suspicious/noUndeclaredEnvVars: direct operator script, never a cached Turbo task.
const localCheckout = process.env.MODERATION_CHECKOUT;
const checkout = localCheckout
  ? resolve(localCheckout)
  : join(repo, ".cache/moderation-platform", commit);
if (!existsSync(join(checkout, "package.json"))) {
  console.log(`Fetching moderation-platform ${commit.slice(0, 7)}`);
  run(repo, "git", ["clone", "--quiet", REMOTE, checkout]);
  run(checkout, "git", ["-c", "advice.detachedHead=false", "checkout", "--quiet", commit]);
  run(checkout, "pnpm", ["install", "--frozen-lockfile"]);
}
console.error(`moderation-platform ${commit.slice(0, 7)} (${checkout})`);

const cf = (...args) => run(checkout, "pnpm", ["exec", "cf", ...args]);
switch (process.argv[2]) {
  case "check":
    cf("deploy", "--dry-run");
    break;
  case "migrate":
    cf("d1", "migrations", "apply", D1);
    break;
  case "deploy":
    cf("deploy");
    break;
  default:
    console.error("Usage: node deploy/moderation/run.mjs <check|migrate|deploy>");
    process.exit(1);
}
