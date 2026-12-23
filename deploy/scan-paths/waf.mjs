/**
 * Plans, applies, checks and undoes the shared WAF baseline, one zone at a
 * time. It only ever writes its own rule: every other rule in a zone keeps its
 * content and its order, and the tool stops if one changed meanwhile.
 *
 * Uses the signed-in `cf` CLI, so it needs no token of its own.
 */
import { execFile } from "node:child_process";
import { readFile, realpath, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ruleFor, ZONES } from "./scan-paths.mjs";

const usage = `Usage: node deploy/scan-paths/waf.mjs
  plan [zone]                    what would change (reads only)
  backup <zone> <file>           save the live rules outside this repository
  apply <zone> <backup file>     add or update the one shared rule
  verify <zone>                  one GET per address: probes 403, the rest as before
  rollback <zone> <backup file>  remove the rule, or restore its earlier version`;

const PHASE = "http_request_firewall_custom";
const REPO = fileURLToPath(new URL("../../", import.meta.url));

/** Runs `cf`; resolves to its JSON, or null when the zone has no custom rules yet. */
export async function cf(args) {
  try {
    const { stdout } = await promisify(execFile)(join(REPO, "node_modules/.bin/cf"), args);
    const start = stdout.indexOf("{");
    return start < 0 ? null : JSON.parse(stdout.slice(start));
  } catch (error) {
    if (args[1] === "entrypoint" && args[2] === "get" && /\[10003\]/.test(error.stderr ?? ""))
      return null;
    throw new Error(`cf ${args.slice(0, 3).join(" ")} failed: ${error.stderr || error.message}`);
  }
}

const read = (run, zone) => run(["rulesets", "entrypoint", "get", PHASE, "--zone", zone]);
const own = (ruleset, zone) => ruleset?.rules?.find((rule) => rule.ref === ruleFor(zone).ref);
const others = (ruleset, zone) =>
  JSON.stringify(
    (ruleset?.rules ?? [])
      .filter((rule) => rule.ref !== ruleFor(zone).ref)
      .map(({ id, version, enabled, expression, action }) => [
        id,
        version,
        enabled,
        expression,
        action,
      ]),
  );
const inSync = (live, wanted) =>
  Boolean(live) && Object.keys(wanted).every((key) => live[key] === wanted[key]);

export async function plan(run, zone) {
  const ruleset = await read(run, zone);
  const live = own(ruleset, zone);
  return {
    zone,
    otherRules: (ruleset?.rules ?? []).length - (live ? 1 : 0),
    change: inSync(live, ruleFor(zone)) ? "none" : live ? "update" : "add",
  };
}

export async function backup(run, zone, file) {
  const target = resolve(file);
  const parent = join(await realpath(dirname(target)), "x");
  if (!relative(await realpath(REPO), parent).startsWith(".."))
    throw new Error("Keep the backup outside this repository.");
  const snapshot = { zone, ruleset: await read(run, zone) };
  await writeFile(target, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o600, flag: "wx" });
}

async function savedState(run, zone, file) {
  const saved = JSON.parse(await readFile(file, "utf8"));
  if (saved.zone !== zone) throw new Error(`This backup is of ${saved.zone}.`);
  return { saved: saved.ruleset, live: await read(run, zone) };
}

async function confirm(run, zone, before, expected) {
  const after = await read(run, zone);
  if (others(after, zone) !== others(before, zone))
    throw new Error("Another rule changed during the update. Compare with the backup.");
  const live = own(after, zone);
  if (expected ? !inSync(live, expected) : Boolean(live))
    throw new Error("The live rule is not what was sent. Compare with the backup.");
}

export async function apply(run, zone, file) {
  const wanted = ruleFor(zone);
  const { saved, live } = await savedState(run, zone, file);
  if ((saved?.version ?? null) !== (live?.version ?? null))
    throw new Error("The rules changed after the backup. Take a new one.");
  const current = own(live, zone);
  if (inSync(current, wanted)) return "unchanged";
  const body = ["--zone", zone, "--body"];
  if (!live) {
    const created = JSON.stringify({ rules: [wanted] });
    await run(["rulesets", "entrypoint", "update", PHASE, ...body, created]);
  } else if (current) {
    const target = [current.id, "--ruleset-id", live.id];
    await run(["rulesets", "rules", "update", ...target, ...body, JSON.stringify(wanted)]);
  } else {
    await run(["rulesets", "rules", "create", live.id, ...body, JSON.stringify(wanted)]);
  }
  await confirm(run, zone, live, wanted);
  return current ? "updated" : "added";
}

export async function rollback(run, zone, file) {
  const { saved, live } = await savedState(run, zone, file);
  const current = own(live, zone);
  if (!current) return "unchanged";
  const target = [current.id, "--ruleset-id", live.id, "--zone", zone];
  const earlier = own(saved, zone);
  if (earlier) {
    const { ref, description, action, enabled, expression } = earlier;
    const restored = { ref, description, action, enabled, expression };
    await run(["rulesets", "rules", "update", ...target, "--body", JSON.stringify(restored)]);
    await confirm(run, zone, live, restored);
    return "restored";
  }
  await run(["rulesets", "rules", "delete", ...target]);
  await confirm(run, zone, live, null);
  return "removed";
}

/** A probe on each checked host must be refused, and each address must answer as before. */
export async function verify(zone, request = fetch) {
  const checks = Object.entries(ZONES[zone].verify);
  const hosts = new Set(checks.map(([url]) => new URL(url).origin));
  const expected = [...[...hosts].map((origin) => [`${origin}/.env`, 403]), ...checks];
  return Promise.all(
    expected.map(async ([url, status]) => {
      const response = await request(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
      await response.body?.cancel();
      return { url, expected: status, actual: response.status, ok: response.status === status };
    }),
  );
}

async function main([command = "plan", zone, file, ...rest]) {
  if (rest.length || (zone && !(zone in ZONES))) throw new Error(usage);
  if (command === "plan" && !file) {
    const zones = zone ? [zone] : Object.keys(ZONES);
    return Promise.all(zones.map((name) => plan(cf, name)));
  }
  if (command === "verify" && zone && !file) {
    const results = await verify(zone);
    if (results.some(({ ok }) => !ok)) process.exitCode = 1;
    return results;
  }
  if (!zone || !file) throw new Error(usage);
  if (command === "backup") return backup(cf, zone, file).then(() => `saved ${file}`);
  if (command === "apply") return apply(cf, zone, file);
  if (command === "rollback") return rollback(cf, zone, file);
  throw new Error(usage);
}

if (import.meta.main) {
  try {
    console.log(await main(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
