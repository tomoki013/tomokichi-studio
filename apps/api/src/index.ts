import { WorkerEntrypoint } from "cloudflare:workers";
import type { ModerationRequest } from "@inquiry-platform/sdk";
import { type Context, Hono } from "hono";
import {
  type ApiBindings as InviteApiBindings,
  registerRemeetInviteRoutes,
} from "./routes/remeet/invites";
import { registerRemeetModerationRoutes } from "./routes/remeet/moderation";
import { registerRemeetReportRoutes } from "./routes/remeet/reports";
import { registerSupportRoute, type SupportDependencies } from "./routes/support";
import { completeDecision, prepareDecision } from "./services/remeet/admin-moderation";
import { cleanUpExpiredInvites } from "./services/remeet/invite-service";
import { D1InviteStore } from "./services/remeet/invite-store";
import { daysUntilManifestExpiry } from "./services/remeet/moderation-service";
import { D1ModerationStore } from "./services/remeet/moderation-store";
import {
  measureReportOutbox,
  type ReportOutboxBindings,
  retryReportOutbox,
} from "./services/remeet/report-outbox";

type ApiBindings = InviteApiBindings & ReportOutboxBindings;

type ApiContext = Context<{ Bindings: ApiBindings }>;

export function createApp(dependencies: SupportDependencies = {}) {
  const app = new Hono<{ Bindings: ApiBindings }>();

  const health = (c: ApiContext) => {
    return c.json({
      ok: true,
      service: "tomokichi-api",
      version: "v1",
    });
  };

  app.get("/api/v1/health", health);
  app.get("/api/health", health);

  registerSupportRoute(app, dependencies);
  // One Worker, one namespace per app: `/remeet/v1/*` is Remeet's, and the
  // service behind it depends on nothing else served here.
  registerRemeetInviteRoutes(app);
  // Content reports. The only route here that ever receives a person's own
  // writing, and only when they asked for it to be looked at — see
  // `routes/remeet/reports.ts`.
  registerRemeetReportRoutes(app);
  // Operator moderation of shared Remeet content. The public half is one
  // cached file with no caller identity attached; the operator half is signed
  // on a Mac this Worker knows nothing about. See routes/remeet/moderation.ts.
  registerRemeetModerationRoutes(app);
  return app;
}

export const app = createApp();

/**
 * Mails the operator when the signed moderation manifest is running out.
 *
 * Signing happens by hand, on a Mac, with a key kept in the Keychain — that is
 * what makes a compromised Worker unable to mint deletion instructions. The
 * cost of that choice is that nothing renews the manifest automatically, and an
 * expired manifest is refused outright by every install: existing tombstones
 * stand, but **no new moderation reaches anybody**. That failure is silent from
 * the operator's side, which is exactly the kind that goes unnoticed for
 * months.
 *
 * So the clock says something first. Thirty days is enough warning to re-sign
 * without hurrying, and the mail repeats nightly until somebody does.
 */
async function warnIfModerationManifestIsExpiring(env: ApiBindings): Promise<void> {
  const database = env.REMEET_INVITES_DB;
  if (!database) return;
  const context = { store: new D1ModerationStore(database) };
  const remaining = await daysUntilManifestExpiry(context);
  if (remaining === null || remaining > 30) return;
  // No content, no ids, no count of who has been moderated: the operator only
  // needs to know that a signature is due.
  const text = [
    `The signed Remeet moderation manifest expires in ${remaining} day(s).`,
    "",
    "Re-sign and publish it from the operator Mac:",
    "  pnpm moderation publish",
    "",
    "Once it expires, every Remeet install refuses the file. Existing hidden",
    "content stays hidden; new moderation actions reach nobody.",
  ].join("\n");
  // One notice a day at most, however many times the cron fires.
  const id = `remeet-moderation-expiry-${new Date().toISOString().slice(0, 10)}`;
  // The notification hub mails the operator and keeps the record. If it does not
  // take the notice, the next night's run says it again: there are thirty of them.
  const result = await env.NOTIFICATION_HUB?.publish("tomokichi-api", {
    id,
    kind: "moderation.manifest_expiring",
    title: `【Remeet・要対応】署名済みマニフェストの期限まで残り ${remaining} 日`,
    body: text,
    requiresAction: true,
  }).catch(() => undefined);
  if (result?.status !== "accepted" && result?.status !== "conflict")
    console.error(JSON.stringify({ event: "manifest_notice_not_accepted" }));
}

async function nightlyWork(env: ApiBindings): Promise<void> {
  if (!env.REMEET_INVITES_DB) return;
  await cleanUpExpiredInvites(new D1InviteStore(env.REMEET_INVITES_DB));
  await warnIfModerationManifestIsExpiring(env);
}

/**
 * Hono answers requests; the default export also answers the clock.
 *
 * One cron, every five minutes, because the account has only five: each run
 * retries the report outbox, and the 03:15 UTC run also does the nightly work.
 *
 * The nightly work is Remeet's: invitations that expired days ago
 * are deleted, so the table cannot be grown without bound by anybody who can
 * reach the create endpoint. Deliberately not done during a request — putting
 * a delete in front of somebody sending an invitation is both slower and, on a
 * bad day, a way to make their invitation fail for a reason that has nothing
 * to do with them.
 */
export default {
  fetch: app.fetch,
  async scheduled(event: { scheduledTime: number }, env: ApiBindings): Promise<void> {
    const at = new Date(event.scheduledTime);
    const nightly = at.getUTCHours() === 3 && at.getUTCMinutes() === 15;
    // Neither may stop the other; a failure still marks the run as failed.
    const runs = await Promise.allSettled([
      retryReportOutbox(env),
      nightly ? nightlyWork(env) : undefined,
    ]);
    await measureReportOutbox(env).catch(() =>
      console.error(JSON.stringify({ event: "report_outbox.measure_failed" })),
    );
    const failed = runs.find((run) => run.status === "rejected");
    if (failed) throw failed.reason;
  },
};

/** Only the inquiry platform binds to this entrypoint (its `SIGNED_MODERATION`
 * adapter for Remeet). No public HTTP route. */
export class RemeetModeration extends WorkerEntrypoint<ApiBindings> {
  async prepare(input: ModerationRequest) {
    if (!this.env.REMEET_INVITES_DB) throw new Error("Moderation storage unavailable");
    return prepareDecision(this.env.REMEET_INVITES_DB as D1Database, input);
  }
  async complete(id: string, envelope: string) {
    if (!this.env.REMEET_INVITES_DB) throw new Error("Moderation storage unavailable");
    return completeDecision(this.env.REMEET_INVITES_DB as D1Database, id, envelope);
  }
}
