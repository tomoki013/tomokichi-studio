import { seedApps } from "./seed/apps.ts";
import { seedReplyTemplates, seedSignature } from "./seed/reply-templates.ts";

/**
 * Tomokichi's starting data for inquiry-platform, in the shape of the
 * platform's `DeploymentSeed` (`apps/api/seed/types.ts` of the pinned release).
 *
 * `studio` is the service for questions about the Studio in general rather
 * than any one app, and where contacts naming no app are filed. Production has
 * had both since migration 0006; they are here so a fresh database ends up the
 * same.
 *
 *   node deploy/inquiry-platform/run.mjs seed --dry-run
 */
export default {
  apps: seedApps,
  replyTemplates: seedReplyTemplates,
  signature: seedSignature,
  services: [{ id: "studio", name: "Tomokichi Studio", slug: "tmkch-io" }],
  defaultServiceId: "studio",
  mailSettings: [
    {
      appSlug: "zakkary",
      supportEmail: "support@zakkary.app",
      fromName: "Zakkaryカスタマーサポート",
      // Sender of the operator's "new ticket" alert only (number, kind and
      // a console link); nothing else on the platform sends from it.
      noreplyEmail: "notification@zakkary.app",
      notificationEmail: "zakkary001@gmail.com",
      // Zakkary's own admin; its inquiry screen lives under /admin/support.
      ticketUrlTemplate: "https://admin.zakkary.app/admin/support?ticket={ticketNumber}",
      // The receipt a new inquiry gets is sent by the platform, written whole
      // by Zakkary's own template (edited in Zakkary's admin; opening and
      // closing included). inquiry-platform v0.11.0+.
      inquiryReceiptTemplate: "zakkary_auto_ack",
    },
    {
      // The travel blog replies from its own verified contact address. Incoming
      // replies are filed on its project through the mail-ingress route.
      appSlug: "tomokichi-diary",
      supportEmail: "contact@tomokichidiary.com",
      fromName: "ともきちの旅行日記",
      notificationEmail: "tomokichidiary@gmail.com",
      // The platform sends the "new ticket" alert, in the same form as the
      // Studio's, from the blog's own domain (its Resend key is scoped to it).
      // The blog mails the inbox itself only when filing here failed.
      noreplyEmail: "notification@tomokichidiary.com",
      notifyByEmail: true,
      // A customer receipt starts the email conversation; the project route
      // quotes its body and copies the private operator recipient.
      inquiryReceipt: true,
      // Managed from the blog's own admin, not from the platform's gateway.
      ticketUrlTemplate: "https://admin.tomokichidiary.com/#/inquiries/{ticketNumber}",
    },
  ],
};
