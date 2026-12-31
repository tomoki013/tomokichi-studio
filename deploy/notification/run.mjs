#!/usr/bin/env node
// Runs tomokichi-notification (the notification hub and its Discord Bot) with
// Tomokichi's production configuration in this directory.
//
//   node deploy/notification/run.mjs check              cf deploy --dry-run
//   node deploy/notification/run.mjs migrate            D1 migrations
//   node deploy/notification/run.mjs deploy
//   node deploy/notification/run.mjs copy-from-core     one-off: hub rows from tomokichi-admin
//   node deploy/notification/run.mjs settings           Zakkary's Discord destination and route
//   node deploy/notification/run.mjs zakkary-reports    Zakkary's analytics reports to Discord
//   node deploy/notification/run.mjs zakkary-monitoring Zakkary's monitoring notices to Discord
//   node deploy/notification/run.mjs operator-mail <on|off> <project>
//                                                       a project's operator mail through the hub
//   node deploy/notification/run.mjs admin <command…>   the hub's own CLI (`pnpm admin --remote`)
//   NAME=… node deploy/notification/run.mjs secret NAME  (use telegram-secrets.sh / discord-secret.sh)
//
// release.json pins the hub's commit. It is cloned into
// .cache/tomokichi-notification/<commit> once and reused.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const REMOTE = "https://github.com/tomoki013/tomokichi-notification.git";
const { commit } = JSON.parse(readFileSync(join(here, "release.json"), "utf8"));
if (!/^[0-9a-f]{40}$/.test(commit)) {
  console.error("release.json must pin a full commit.");
  process.exit(1);
}

// Production resources. None of these are secrets; the secrets are
// TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, DISCORD_BOT_TOKEN and the EMAIL_* pairs
// on the Worker.
const CORE_D1 = "a9be323d-d2b6-48e7-a762-743b2997c2e3";
const env = {
  ...process.env,
  NOTIFICATION_WORKER_NAME: "tomokichi-notification",
  NOTIFICATION_D1_NAME: "tomokichi-notification",
  NOTIFICATION_D1_ID: "87c530c8-7de8-447d-9ea2-651b2d0ae1fa",
  NOTIFICATION_QUEUE: "tomokichi-notification-jobs",
  NOTIFICATION_HOST: "notify.tmkch.io",
  NOTIFICATION_WORKERS_DEV: "false",
  // Read by tomokichi-status. A release without this setting ignores it.
  NOTIFICATION_METRICS_DATASET: "tomokichi_app_signals",
  NOTIFICATION_DISCORD_CONFIG: join(here, "discord.json"),
};

function run(cwd, bin, args, options = {}) {
  const result = spawnSync(bin, args, { cwd, stdio: "inherit", env, ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result;
}

// biome-ignore lint/suspicious/noUndeclaredEnvVars: direct operator script, never a cached Turbo task.
const localCheckout = process.env.NOTIFICATION_CHECKOUT;
const checkout = localCheckout
  ? resolve(localCheckout)
  : join(repo, ".cache/tomokichi-notification", commit);
if (!existsSync(join(checkout, "package.json"))) {
  console.log(`Fetching tomokichi-notification ${commit.slice(0, 7)}`);
  run(repo, "git", ["clone", "--quiet", REMOTE, checkout]);
  run(checkout, "git", ["-c", "advice.detachedHead=false", "checkout", "--quiet", commit]);
  run(checkout, "pnpm", ["install", "--frozen-lockfile"]);
}
console.error(`tomokichi-notification ${commit.slice(0, 7)} (${checkout})`);

const cf = (args, options) => run(checkout, "pnpm", ["exec", "cf", ...args], options);
const admin = (args) => run(checkout, "pnpm", ["admin", "--remote", ...args]);

function d1(id, batch) {
  const result = spawnSync(
    "pnpm",
    ["exec", "cf", "d1", "raw", id, "--batch", JSON.stringify(batch)],
    {
      cwd: checkout,
      env: { ...env, CF_QUIET: "1" },
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    },
  );
  if (result.status !== 0) {
    console.error(result.stderr);
    process.exit(result.status ?? 1);
  }
  return JSON.parse(result.stdout);
}

// Operator mail, by project: which events of which hub service go to which mailbox.
// `publisher` registers a service that only this mail needs. The addresses are in the
// hub's D1. `contact.received_by_mail` is left out: that mail is forwarded as it is.
const ticketEvents = ["contact.received", "report.received", "report.appealed", "delivery.failed"];
// Core publishes for the inquiries, the moderation platform for the reports.
const both = ["support-core", "moderation"];
const operatorMail = {
  studio: { mailbox: "mail-studio", services: { "tmkch-io": { events: ticketEvents } } },
  remeet: {
    mailbox: "mail-studio",
    services: { remeet: { events: ticketEvents, publisher: both, label: "Remeet" } },
  },
  colorvia: { mailbox: "mail-studio", services: { colorvia: { events: ticketEvents } } },
  yohaku: { mailbox: "mail-studio", services: { yohaku: { events: ticketEvents } } },
  unassigned: {
    mailbox: "mail-studio",
    services: {
      unassigned: {
        events: [...ticketEvents, "contact.waiting"],
        publisher: "support-core",
        label: "未分類の問い合わせ",
      },
    },
  },
  // Not a product: what the platforms are tested with.
  "platform-test": {
    mailbox: "mail-studio",
    services: {
      "platform-test": {
        events: [...ticketEvents, "contact.waiting"],
        publisher: both,
        label: "基盤のテスト",
      },
    },
  },
  // Core has not mailed the blog about a new inquiry since the blog stopped doing it itself.
  diary: { mailbox: "mail-diary", services: { "tomokichi-diary": { events: ticketEvents } } },
  zakkary: {
    mailbox: "mail-zakkary",
    services: { zakkary: { events: ticketEvents, publisher: both, label: "Zakkary" } },
  },
  // Contacts Core holds while its database is down. Separate from the events above:
  // Core never mails these itself, so every project needs them at once.
  "held-contacts": {
    services: Object.fromEntries(
      Object.entries({
        "tmkch-io": "mail-studio",
        remeet: "mail-studio",
        colorvia: "mail-studio",
        yohaku: "mail-studio",
        "tomokichi-diary": "mail-diary",
        zakkary: "mail-zakkary",
      }).map(([service, mailbox]) => [service, { events: ["contact.waiting"], mailbox }]),
    ),
  },
  // The product Workers' own notices.
  "studio-api": {
    mailbox: "mail-studio",
    services: {
      "tomokichi-api": { events: ["*"], publisher: "tomokichi-api", label: "Studio API" },
    },
  },
  // Unused since the blog hands contacts to Core only. Kept so that it can be switched off.
  "diary-api": {
    mailbox: "mail-diary",
    services: {
      "tomokichi-diary-api": {
        events: ["*"],
        publisher: "tomokichi-diary-api",
        label: "ともきちの旅行日記 運営",
      },
    },
  },
  "zakkary-api": {
    mailbox: "mail-zakkary",
    services: {
      "zakkary-ops": { events: ["*"], publisher: "zakkary-api", label: "Zakkary 運営" },
    },
  },
  // Zakkary's automatic search limits. Usage itself is tomokichi-status's to watch.
  "zakkary-monitor": {
    mailbox: "mail-zakkary",
    services: { "zakkary-monitor": { events: ["*"] } },
  },
};

function setOperatorMail(state, project) {
  const target = Object.hasOwn(operatorMail, project ?? "") ? operatorMail[project] : undefined;
  if (!target || !["on", "off"].includes(state)) {
    console.error(
      `Usage: node deploy/notification/run.mjs operator-mail <on|off> <${Object.keys(operatorMail).join("|")}>`,
    );
    process.exit(1);
  }
  const enabled = state === "on";
  const put = (kind, id, value) =>
    run(checkout, "pnpm", ["admin", "--remote", "config-put", kind, id, "-"], {
      input: JSON.stringify(value),
      stdio: ["pipe", "inherit", "inherit"],
    });
  for (const [service, { events, publisher, label, mailbox }] of Object.entries(target.services)) {
    const routes = () => {
      for (const event of events)
        put("routing", `mail-${service}-${event === "*" ? "all" : event.replaceAll(".", "-")}`, {
          label: `${service} をメールへ`,
          service,
          event,
          destination: mailbox ?? target.mailbox,
          enabled,
        });
    };
    const register = () => publisher && put("services", service, { label, publisher, enabled });
    // A registered service without a route would accept a notice and send it nowhere.
    if (enabled) {
      routes();
      register();
    } else {
      register();
      routes();
    }
  }
}

const literal = (value) =>
  value === null
    ? "NULL"
    : typeof value === "number"
      ? String(value)
      : `'${String(value).replaceAll("'", "''")}'`;

// Parents before children. Sessions and interaction receipts are short-lived
// and stay behind; operators sign in again.
const tables = [
  "notification_hub_operators",
  "notification_hub_accounts",
  "notification_hub_settings",
  "notification_hub_service_keys",
  "notification_hub_notifications",
  "notification_hub_deliveries",
  "notification_hub_action_jobs",
  "notification_hub_audit",
];

function copyFromCore() {
  for (const table of tables) {
    const [read] = d1(CORE_D1, [{ sql: `SELECT * FROM ${table}` }]);
    const { columns, rows } = read.results;
    const statements = rows.map((row) => ({
      sql: `INSERT OR IGNORE INTO ${table}(${columns.join(",")}) VALUES (${row.map(literal).join(",")})`,
    }));
    for (let i = 0; i < statements.length; i += 50)
      d1(env.NOTIFICATION_D1_ID, statements.slice(i, i + 50));
    const [count] = d1(env.NOTIFICATION_D1_ID, [{ sql: `SELECT count(*) AS n FROM ${table}` }]);
    console.log(`${table}: ${rows.length} read, ${count.results.rows[0][0]} in the hub`);
  }
}

const [command, ...rest] = process.argv.slice(2);
switch (command) {
  case "check":
    cf(["deploy", "--dry-run"]);
    break;
  case "migrate":
    admin(["migrate"]);
    break;
  case "deploy":
    cf(["deploy"]);
    break;
  case "copy-from-core":
    copyFromCore();
    break;
  case "settings":
    // Studio apps other than tmkch-io: inquiries to Telegram (added 2026-12-07;
    // tmkch-io, tomokichi-diary and zakkary were copied from Core).
    for (const service of ["remeet", "colorvia", "yohaku"]) {
      admin(["config-put", "services", service, join(here, `settings/services.${service}.json`)]);
      admin(["config-put", "routing", service, join(here, `settings/routing.${service}.json`)]);
    }
    admin([
      "config-put",
      "providers",
      "discord-zakkary",
      join(here, "settings/providers.discord-zakkary.json"),
    ]);
    admin([
      "config-put",
      "routing",
      "zakkary-discord",
      join(here, "settings/routing.zakkary-discord.json"),
    ]);
    admin([
      "config-put",
      "routing",
      "zakkary-discord-replies",
      join(here, "settings/routing.zakkary-discord-replies.json"),
    ]);
    admin([
      "config-put",
      "routing",
      "zakkary-discord-mail",
      join(here, "settings/routing.zakkary-discord-mail.json"),
    ]);
    break;
  case "zakkary-reports":
    // Destination and route first: a registered service without a route would
    // accept a report and send it nowhere.
    for (const [kind, id] of [
      ["providers", "discord-zakkary-reports"],
      ["routing", "zakkary-reports"],
      ["services", "zakkary-reports"],
    ])
      admin(["config-put", kind, id, join(here, `settings/${kind}.${id}.json`)]);
    break;
  case "zakkary-monitoring":
    // Only the version written for the Zakkary team (`variant`); a notice
    // without one is not sent there.
    for (const [kind, id] of [
      ["providers", "discord-zakkary-monitoring"],
      ["routing", "zakkary-discord-status"],
      ["routing", "zakkary-discord-monitor"],
    ])
      admin(["config-put", kind, id, join(here, `settings/${kind}.${id}.json`)]);
    break;
  case "operator-mail":
    setOperatorMail(...rest);
    break;
  case "secret": {
    // The value comes from the environment (see the *-secrets.sh scripts), never argv of the caller.
    const [name] = rest;
    if (
      ![
        "TELEGRAM_BOT_TOKEN",
        "TELEGRAM_WEBHOOK_SECRET",
        "DISCORD_BOT_TOKEN",
        "EMAIL_API_KEY",
        "EMAIL_FROM",
        "EMAIL_API_KEY_ZAKKARY",
        "EMAIL_FROM_ZAKKARY",
      ].includes(name) ||
      !env[name]
    ) {
      console.error("Usage: NAME=value node deploy/notification/run.mjs secret <NAME>");
      process.exit(1);
    }
    cf(
      [
        "workers",
        "secrets",
        "update",
        name,
        "--worker",
        env.NOTIFICATION_WORKER_NAME,
        "--type",
        "secret_text",
        "--text",
        env[name],
      ],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    console.log(`${name} set`);
    break;
  }
  case "admin":
    admin(rest);
    break;
  default:
    console.error(
      "Usage: node deploy/notification/run.mjs <check|migrate|deploy|copy-from-core|settings|zakkary-reports|zakkary-monitoring|operator-mail|admin …>",
    );
    process.exit(1);
}
