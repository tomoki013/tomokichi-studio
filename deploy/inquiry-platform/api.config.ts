// Tomokichi's deployment of inquiry-platform's Core (apps/api): inquiry-core.
// Paths are relative to apps/<app>/ of the pinned inquiry-platform release
// (deploy/inquiry-platform/run.mjs → scripts/deploy.mjs). Secrets are not here:
// set them with `cf workers secrets update <NAME> --worker inquiry-core --type secret_text`.
/**
 * Projects whose operator mail the notification hub sends (deploy/notification).
 * Switch one project at a time: `run.mjs operator-mail on <project>` there first,
 * then add its service id here and deploy the api. Undo in the reverse order.
 */
const OPERATOR_MAIL_VIA_HUB: string[] = [
  "6318d8fb-fbb8-4238-a900-37104bf36bfe", // colorvia
  "a2f8b694-f378-44fc-bdf8-0180382e1420", // yohaku
  "b39dd1ed-0efa-4db1-b2a1-5f41e99dbc0f", // remeet
  "studio", // studio
  "unassigned", // unassigned
  "d33ca505-5b51-43ac-98d6-f58a5ce71f6b", // zakkary
];
/** Not a product: what the platforms are tested with in production (storage-migrations/0043). */
const TEST_PROJECT = "7e57a11d-0000-4000-8000-000000000001";
const mailsDirectly = (serviceId: string) => !OPERATOR_MAIL_VIA_HUB.includes(serviceId);

/** Service id → the project on the ticket platform, which goes by the slug. */
const ticketProjects = {
  "6318d8fb-fbb8-4238-a900-37104bf36bfe": { project: "colorvia", name: "Colorvia", switched: true },
  "a2f8b694-f378-44fc-bdf8-0180382e1420": { project: "yohaku", name: "Yohaku", switched: true },
  studio: { project: "tmkch-io", name: "Tomokichi Studio", switched: true },
  "894c3155-a5ef-42c9-a356-ad97186cf8e4": {
    project: "tomokichi-diary",
    name: "ともきちの旅行日記",
    switched: true,
  },
  "b39dd1ed-0efa-4db1-b2a1-5f41e99dbc0f": { project: "remeet", name: "Remeet", switched: true },
  "d33ca505-5b51-43ac-98d6-f58a5ce71f6b": { project: "zakkary", name: "Zakkary", switched: true },
  unassigned: { project: "unassigned", name: "未分類", switched: true },
  [TEST_PROJECT]: { project: "platform-test", name: "基盤のテスト", switched: true },
};
const ticketSlugs = Object.values(ticketProjects).map(({ project }) => project);

/** What a project gets when it is not listed in PROJECT_FEATURES, without the operator mail. */
const everythingButMail = {
  reply: true,
  receipt: true,
  inbound: true,
  attachments: true,
  drafts: true,
  templates: true,
  signature: true,
  sla: true,
  assignment: true,
  classification: true,
  relations: true,
};

export default ({ bindings, defineConfig, exports, triggers }) =>
  defineConfig({
    worker: {
      name: "inquiry-core",
      compatibilityDate: "2026-07-23",
      entrypoint: "src/index.ts",
      workersDev: false,
      triggers: [triggers.scheduled({ schedule: "*/5 * * * *" })],
      observability: { enabled: true, traces: { enabled: false } },
      // Never remove this: Cloudflare would have to delete the contacts held in it.
      exports: { HeldContacts: exports.durableObject({ storage: "sqlite" }) },
      env: {
        PII_REQUIRED: bindings.text("true"),
        SUPPORT_EMAIL: bindings.text("support@tmkch.io"),
        SUPPORT_FROM_NAME: bindings.text("Tomokichi Studio Support"),
        NOREPLY_EMAIL: bindings.text("notification@tmkch.io"),
        REPORT_EMAIL: bindings.text("report@tmkch.io"),
        DEFAULT_SUPPORT_URL: bindings.text("https://tmkch.io/support"),
        ADMIN_ORIGIN: bindings.text("https://admin.tmkch.io"),
        BRANDING: bindings.json({
          consoleName: "Tomokichi Studio",
          consoleShortName: "Tomokichi",
          defaultSignature:
            "Tomokichi Studio\n髙木友喜 / Tomoki Takagi\n────────────────────────\nhttps://tmkch.io\nsupport@tmkch.io  ·  080-6648-1475",
          legacySignatures: [
            "────────────────────────\nTomokichi Studio\n髙木 友喜\n\nWeb: https://tmkch.io\nEmail: support@tmkch.io\nTEL: 080-6648-1475\n────────────────────────",
          ],
          mailLogo: {
            url: "https://tmkch.io/assets/mail-logo.png",
            alt: "Tomokichi Studio",
          },
          replyClosing: "以上、よろしくお願いいたします。",
          defaultProjectId: "studio",
        }),
        SIGNED_MODERATION: bindings.json({
          remeet: "REMEET_MODERATION",
        }),
        PROJECT_FEATURES: bindings.json({
          // Stopped: it takes in and sends nothing, and its records stay readable. To test with it
          // again, drop both `enabled` and run `deploy/notification/run.mjs operator-mail on platform-test`.
          [TEST_PROJECT]: {
            inquiry: { ...everythingButMail, enabled: false },
            report: { ...everythingButMail, enabled: false },
            moderationPlatform: true,
          },
          ...(mailsDirectly("unassigned")
            ? {}
            : {
                unassigned: {
                  inquiry: { ...everythingButMail, newFromEmail: true },
                  report: everythingButMail,
                },
              }),
          "6318d8fb-fbb8-4238-a900-37104bf36bfe": {
            inquiryShare: true,
            inquiry: {
              reply: true,
              receipt: true,
              inbound: true,
              attachments: true,
              drafts: true,
              templates: true,
              signature: true,
              notifyEmail: mailsDirectly("6318d8fb-fbb8-4238-a900-37104bf36bfe"),
              sla: true,
              assignment: true,
              classification: true,
              relations: true,
            },
            report: {
              enabled: false,
            },
          },
          "a2f8b694-f378-44fc-bdf8-0180382e1420": {
            inquiryShare: true,
            inquiry: {
              reply: true,
              receipt: true,
              inbound: true,
              attachments: true,
              drafts: true,
              templates: true,
              signature: true,
              notifyEmail: mailsDirectly("a2f8b694-f378-44fc-bdf8-0180382e1420"),
              sla: true,
              assignment: true,
              classification: true,
              relations: true,
            },
            report: {
              enabled: false,
            },
          },
          studio: {
            inquiryShare: true,
            inquiry: {
              reply: true,
              receipt: true,
              inbound: true,
              newFromEmail: true,
              drafts: true,
              templates: true,
              signature: true,
              attachments: true,
              notifyEmail: mailsDirectly("studio"),
              sla: true,
              assignment: true,
              classification: true,
              relations: true,
            },
            report: {
              enabled: false,
            },
          },
          "b39dd1ed-0efa-4db1-b2a1-5f41e99dbc0f": {
            moderationPlatform: true,
            inquiryShare: true,
            inquiry: {
              reply: true,
              receipt: true,
              inbound: true,
              attachments: true,
              drafts: true,
              templates: true,
              signature: true,
              notifyEmail: mailsDirectly("b39dd1ed-0efa-4db1-b2a1-5f41e99dbc0f"),
              sla: true,
              assignment: true,
              classification: true,
              relations: true,
            },
            report: {
              reply: true,
              receipt: true,
              inbound: true,
              attachments: true,
              drafts: true,
              templates: true,
              signature: true,
              notifyEmail: mailsDirectly("b39dd1ed-0efa-4db1-b2a1-5f41e99dbc0f"),
              assignment: true,
              classification: true,
              relations: true,
            },
          },
          "894c3155-a5ef-42c9-a356-ad97186cf8e4": {
            inquiryShare: true,
            inquiry: {
              reply: true,
              receipt: true,
              inbound: true,
              newFromEmail: true,
              drafts: true,
              templates: true,
              signature: true,
              attachments: true,
              sla: true,
              assignment: true,
              classification: true,
              relations: true,
            },
            report: {
              enabled: false,
            },
          },
          "d33ca505-5b51-43ac-98d6-f58a5ce71f6b": {
            moderationPlatform: true,
            inquiryShare: true,
            inquiry: {
              reply: true,
              receipt: true,
              inbound: true,
              newFromEmail: true,
              drafts: true,
              templates: true,
              signature: true,
              attachments: true,
              notifyEmail: mailsDirectly("d33ca505-5b51-43ac-98d6-f58a5ce71f6b"),
              sla: true,
              assignment: true,
              classification: true,
            },
            report: {
              reply: true,
              receipt: true,
              inbound: true,
              attachments: true,
              drafts: true,
              templates: true,
              signature: true,
              notifyEmail: mailsDirectly("d33ca505-5b51-43ac-98d6-f58a5ce71f6b"),
              assignment: true,
              classification: true,
            },
          },
        }),
        DEFAULT_MAIL_PROJECT_ID: bindings.text("studio"),
        PROJECT_MAIL_PROVIDERS: bindings.json({
          [TEST_PROJECT]: {
            apiKeyBinding: "MAIL_API_KEY",
            ticketNumberReceipt: true,
            inquiryReceiptNumberAt: "end",
            replyTicketNumberAt: "end",
          },
          studio: {
            apiKeyBinding: "MAIL_API_KEY",
            replyCcSupport: "inquiry",
            inquiryReceiptTemplate: "inquiry_receipt_studio",
            // The receipt ends at the template; 以上、よろしく… is for replies. v0.24.0+.
            receiptClosing: false,
            ticketNumberReceipt: true,
            inquiryReceiptNumberAt: "end",
            replyTicketNumberAt: "end",
          },
          "6318d8fb-fbb8-4238-a900-37104bf36bfe": {
            apiKeyBinding: "MAIL_API_KEY",
            replyCcSupport: "inquiry",
            inquiryReceiptTemplate: "inquiry_receipt_studio",
            // The receipt ends at the template; 以上、よろしく… is for replies. v0.24.0+.
            receiptClosing: false,
            ticketNumberReceipt: true,
            inquiryReceiptNumberAt: "end",
            replyTicketNumberAt: "end",
          },
          "a2f8b694-f378-44fc-bdf8-0180382e1420": {
            apiKeyBinding: "MAIL_API_KEY",
            replyCcSupport: "inquiry",
            inquiryReceiptTemplate: "inquiry_receipt_studio",
            // The receipt ends at the template; 以上、よろしく… is for replies. v0.24.0+.
            receiptClosing: false,
            ticketNumberReceipt: true,
            inquiryReceiptNumberAt: "end",
            replyTicketNumberAt: "end",
          },
          "b39dd1ed-0efa-4db1-b2a1-5f41e99dbc0f": {
            apiKeyBinding: "MAIL_API_KEY",
            replyCcSupport: "inquiry",
            inquiryReceiptTemplate: "inquiry_receipt_studio",
            // The receipt ends at the template; 以上、よろしく… is for replies. v0.24.0+.
            receiptClosing: false,
            ticketNumberReceipt: true,
            inquiryReceiptNumberAt: "end",
            replyTicketNumberAt: "end",
          },
          "d33ca505-5b51-43ac-98d6-f58a5ce71f6b": {
            apiKeyBinding: "MAIL_API_KEY_ZAKKARY",
            defaultSignature:
              "Zakkary運営事務局\nカスタマーサポート\nhttps://zakkary.app\nsupport@zakkary.app",
            supportUrl: "https://zakkary.app/contact",
            // The receipt ends at the template; 以上、よろしく… is for replies. v0.24.0+.
            receiptClosing: false,
            inquiryReceiptNumberAt: "end",
            ticketNumberReceipt: true,
            replyCcSupport: true,
            logo: {
              url: "https://zakkary.app/images/zakkary-app-icon.jpg",
              alt: "Zakkary",
            },
            reportReceiptTemplate: "zakkary_report_receipt",
            senderDomains: ["zakkary.app"],
          },
          "894c3155-a5ef-42c9-a356-ad97186cf8e4": {
            apiKeyBinding: "MAIL_API_KEY_TOMOKICHI_DIARY",
            signatureAccentColor: "#c9927d",
            supportEmail: "contact@tomokichidiary.com",
            requireVerifiedReplyParent: true,
            inquiryReceiptQuoteBody: true,
            inquiryReceiptCopyToNotification: false,
            replyCcSupport: true,
            inquiryReceiptNumberAt: "end",
            // New mail and console replies: "subject [TK-000123]". v0.26.0+.
            outboundTicketNumberAt: "end",
            // Own mail: any tomokichidiary.com address, plus the operator's personal
            // mailbox kept in the Secret below (not in this public config). v0.27.0+.
            senderDomains: ["tomokichidiary.com"],
            senderAddressesBinding: "DIARY_SENDER_ADDRESSES",
            defaultSignature:
              "ともきちの旅行日記\n髙木 友喜\nhttps://tomokichidiary.com\ncontact@tomokichidiary.com",
            supportUrl: "https://tomokichidiary.com/contact",
            replyClosing: "",
          },
        }),
        EXTERNAL_MAIL_IDENTITIES: bindings.json({
          "894c3155-a5ef-42c9-a356-ad97186cf8e4": [
            {
              address: "contact@tomokichidiary.com",
              name: "ともきちの旅行日記",
              signature:
                "ともきちの旅行日記\n髙木 友喜\nhttps://tomokichidiary.com\ncontact@tomokichidiary.com",
              verified: true,
            },
          ],
        }),
        EXTERNAL_MAIL_OPERATORS: bindings.json({
          "894c3155-a5ef-42c9-a356-ad97186cf8e4": ["18549efb-3bd8-599e-a5a8-146e410fd06b"],
        }),
        EXTERNAL_MAIL_RETENTION_DAYS: bindings.json({
          "894c3155-a5ef-42c9-a356-ad97186cf8e4": 365,
        }),
        EXTERNAL_MAIL_REVIEW_URLS: bindings.json({
          "894c3155-a5ef-42c9-a356-ad97186cf8e4":
            "https://admin.tomokichidiary.com/#/inquiries/mail",
        }),
        REMEET_MODERATION: bindings.worker({
          worker: "tomokichi-api",
          exportName: "RemeetModeration",
        }),
        // Operator notifications (Telegram, Discord) are the hub's job: Core only publishes
        // events. See deploy/notification.
        NOTIFICATION_HUB: bindings.worker({
          worker: "tomokichi-notification",
          exportName: "EventPublisher",
          props: { publisher: "support-core" },
        }),
        // Decides the reports of the projects with `moderationPlatform: true`. See deploy/moderation.
        MODERATION: bindings.worker({
          worker: "moderation-core",
          exportName: "Moderation",
          props: {
            caller: "inquiry-platform",
            projects: ["platform-test", "zakkary", "remeet"],
            can: ["intake", "read", "import"],
          },
        }),
        // The ticket platform (tickets.tmkch.io). It gets copies of a project's tickets, and with
        // `switched: true` it owns the inquiries. Before removing `switched` again, read
        // docs/operations/tickets.md in inquiry-platform: later changes are only over there.
        TICKET_PROJECTS: bindings.json(ticketProjects),
        TICKET_PLATFORM: bindings.worker({
          worker: "ticket-core",
          exportName: "Tickets",
          props: {
            caller: "inquiry-platform",
            projects: ticketSlugs,
            can: ["read", "import", "admin", "intake", "operate"],
          },
        }),
        TICKET_PLATFORM_V1: bindings.worker({
          worker: "ticket-core",
          exportName: "TicketsV1",
          props: { caller: "inquiry-platform", projects: ticketSlugs, can: ["read"] },
        }),
        // Holds contacts while D1 cannot take them and files them later.
        // To switch it off, remove this binding and keep `exports` above.
        HELD_CONTACTS: bindings.durableObject({
          worker: "inquiry-core",
          exportName: "HeldContacts",
        }),
        // What waits, read by tomokichi-status. A release that does not know it ignores it.
        METRICS: bindings.analyticsEngineDataset({ name: "tomokichi_app_signals" }),
        DB: bindings.d1({ name: "inquiry-core", id: "a9be323d-d2b6-48e7-a762-743b2997c2e3" }),
        PRIVATE_FILES: bindings.r2({ name: "inquiry-files" }),
      },
    },
  });
