import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { matches, ruleFor } from "./scan-paths.mjs";
import { apply, backup, plan, rollback, verify } from "./waf.mjs";

const zone = "tmkch.io";
const foreign = { id: "f1", ref: "theirs", version: "1", action: "block", enabled: true };

/** A zone's custom rules behind the same commands the CLI takes. */
function fakeZone(rules) {
  let ruleset = rules && { id: "rs", version: "1", rules };
  const calls = [];
  const bump = (next) => {
    ruleset = { id: "rs", version: String(Number(ruleset?.version ?? 0) + 1), rules: next };
  };
  const run = async (args) => {
    const [, group, verb, id] = args;
    const sent = args.includes("--body") ? JSON.parse(args[args.indexOf("--body") + 1]) : null;
    if (verb !== "get") calls.push(`${group} ${verb}`);
    if (group === "entrypoint" && verb === "update")
      bump(sent.rules.map((r) => ({ id: "n", ...r })));
    if (group === "rules" && verb === "create") bump([...ruleset.rules, { id: "n", ...sent }]);
    if (group === "rules" && verb === "update")
      bump(ruleset.rules.map((rule) => (rule.id === id ? { ...rule, ...sent } : rule)));
    if (group === "rules" && verb === "delete") bump(ruleset.rules.filter((r) => r.id !== id));
    return ruleset ? structuredClone(ruleset) : null;
  };
  return { run, calls, bump, rules: () => ruleset?.rules };
}

let directory;
let file;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "waf-"));
  file = join(directory, "before.json");
});
afterEach(() => rm(directory, { recursive: true }));

test("adds the rule to an empty zone, then removes it", async () => {
  const live = fakeZone(null);
  assert.equal((await plan(live.run, zone)).change, "add");
  await backup(live.run, zone, file);
  assert.equal(await apply(live.run, zone, file), "added");
  assert.equal((await plan(live.run, zone)).change, "none");
  assert.equal(await rollback(live.run, zone, file), "removed");
  assert.deepEqual(live.rules(), []);
});

test("never replaces the rules that are already there", async () => {
  const live = fakeZone([foreign]);
  await backup(live.run, zone, file);
  await apply(live.run, zone, file);
  assert.deepEqual(live.calls, ["rules create"]);
  assert.deepEqual(live.rules()[0], foreign);
  await rollback(live.run, zone, file);
  assert.deepEqual(live.rules(), [foreign]);
});

test("updates an older version of the rule, and restores it", async () => {
  const older = { id: "o", ...ruleFor(zone), expression: '(http.request.uri.path eq "/.env")' };
  const live = fakeZone([older]);
  await backup(live.run, zone, file);
  assert.equal(await apply(live.run, zone, file), "updated");
  assert.equal(await rollback(live.run, zone, file), "restored");
  assert.deepEqual(live.rules(), [older]);
});

test("stops when the rules changed after the backup", async () => {
  const live = fakeZone([foreign]);
  await backup(live.run, zone, file);
  live.bump([foreign, { ...foreign, id: "f2" }]);
  await assert.rejects(apply(live.run, zone, file), /changed after the backup/);
  assert.deepEqual(live.calls, []);
});

test("refuses a backup of another zone, or one inside the repository", async () => {
  const live = fakeZone(null);
  await backup(live.run, "nobo.page", file);
  await assert.rejects(apply(live.run, zone, file), /backup is of nobo\.page/);
  const inside = fileURLToPath(new URL("./before.json", import.meta.url));
  await assert.rejects(backup(live.run, zone, inside), /outside this repository/);
});

test("verification fails when a probe gets through or a page is refused", async () => {
  const answer = (status) => async (url) =>
    new Response(null, { status: status(new URL(url).pathname) });
  const good = await verify(
    "tomokichi.dev",
    answer((path) => (matches(path) ? 403 : 200)),
  );
  assert.ok(good.every(({ ok }) => ok));
  const open = await verify(
    "tomokichi.dev",
    answer(() => 200),
  );
  assert.deepEqual(
    open.map(({ ok }) => ok),
    [false, true],
  );
});
