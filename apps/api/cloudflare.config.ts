import { bindings, defineConfig, triggers } from "cf/config";

// The API Worker's only configuration (cf CLI): deploys (`cf deploy`), the vitest
// pool (`config: true`), types (`cf workers types`) and `src/inquiry-binding.test.ts`
// all read this file. wrangler.config.ts holds the build settings cf delegates to
// wrangler.

export default defineConfig({
  worker: {
    name: "tomokichi-api",
    compatibilityDate: "2026-07-23",
    entrypoint: "src/index.ts",
    observability: {
      enabled: true,
    },
    // Nightly, to delete invitations that expired days ago. See
    // `scheduled` in src/index.ts.
    triggers: [
      triggers.scheduled({
        schedule: "17 3 * * *",
      }),
      triggers.scheduled({
        schedule: "*/5 * * * *",
      }),
    ],
    env: {
      // Remeet invitations. The public URL is the site's, never this API's.
      REMEET_INVITE_BASE_URL: bindings.text("https://remeet.tmkch.io"),
      REMEET_INVITE_TTL_DAYS: bindings.text("7"),
      SUPPORT_TO_EMAIL: bindings.text("gaomuyouxi81@gmail.com"),
      // The Studio's own address, now that tmkch.io is a verified sending domain
      // in Resend. It was `onboarding@resend.dev` — Resend's shared sandbox
      // sender — for as long as the domain was unverified. `Reply-To` is still
      // the person who wrote in, so answering a notification still reaches them
      // and not this address.
      SUPPORT_FROM_EMAIL: bindings.text("Tomokichi Support <support@tmkch.io>"),
      MAIN_SITE_ORIGIN: bindings.text("https://tmkch.io"),
      MAIN_SITE_WORKERS_ORIGIN: bindings.text("https://tomokichi-main.tomoki-ttttt.workers.dev"),
      REMEET_INVITES_DB: bindings.d1({
        name: "remeet-invites",
        id: "c8f57258-616a-4d1e-a068-93394c07e465",
      }),
      // Photos attached to reported content. Private, and with a lifecycle
      // rule deleting objects after 30 days — set on the bucket itself, and
      // matched by the retention stated in the privacy policy.
      REMEET_REPORTS_BUCKET: bindings.r2({
        name: "remeet-reports",
      }),
      // The inquiry platform (github.com/tomoki013/inquiry-platform), through its
      // `Intake` entrypoint: submit contacts, reports and report evidence, and
      // nothing else — no reads, no notes. `props` is what the platform checks:
      // which projects this Worker may submit for, and that it may file a contact
      // not about any one app (the form's "other"). `projects` must cover every
      // app the support form offers; `src/inquiry-binding.test.ts` holds it to that.
      // Requires a platform deployment that has `Intake` (inquiry-platform PR #2).
      INQUIRY: bindings.worker({
        worker: "tomokichi-admin-core",
        exportName: "Intake",
        props: {
          caller: "tomokichi-api",
          projects: [
            "remeet",
            "tripory",
            "colorvia",
            "yohaku",
            "quiet-solitaire",
            "pictole",
            "soonish",
            "tana",
            "rough-board",
            "doodle",
          ],
          allowUnassigned: true,
        },
      }),
      // Notices to the operator (deploy/notification).
      NOTIFICATION_HUB: bindings.worker({
        worker: "tomokichi-notification",
        exportName: "EventPublisher",
        props: { publisher: "tomokichi-api" },
      }),
      SUPPORT_RATE_LIMITER: bindings.rateLimit({
        namespace: "1001",
        simple: { limit: 3, period: 60 },
      }),
      REMEET_INVITE_CREATE_LIMITER: bindings.rateLimit({
        namespace: "2001",
        simple: { limit: 5, period: 60 },
      }),
      REMEET_INVITE_RESOLVE_LIMITER: bindings.rateLimit({
        namespace: "2002",
        simple: { limit: 15, period: 60 },
      }),
      // A wrong code spends five of these, so guessing costs two attempts a
      // minute while using a code you were given costs one.
      REMEET_INVITE_CODE_LIMITER: bindings.rateLimit({
        namespace: "2003",
        simple: { limit: 10, period: 60 },
      }),
      REMEET_INVITE_REVOKE_LIMITER: bindings.rateLimit({
        namespace: "2004",
        simple: { limit: 10, period: 60 },
      }),
      // Content reports. Tighter than support, because each one creates mail
      // and an object in R2 — but not so tight that somebody who has just been
      // sent several unpleasant things cannot report all of them.
      REMEET_REPORT_LIMITER: bindings.rateLimit({
        namespace: "2005",
        simple: { limit: 5, period: 60 },
      }),
      // No limiter for the moderation manifest. It is a single cached public file
      // with no caller identity attached, served from the edge — rate limiting it
      // per IP would cost a KV write per request to protect a cache hit, and
      // would be the only part of this feature that looked at who was asking.
      // The operator routes are protected by a bearer token instead.
    },
  },
});
