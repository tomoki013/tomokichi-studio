import { env as workerEnv } from "cloudflare:workers";
import { expect, it, vi } from "vitest";
import { createApp } from "../index";
import { measureReportOutbox, type ReportOutboxBindings } from "./remeet/report-outbox";
import { recordIntake } from "./signals";

const signals = () => {
  const writeDataPoint = vi.fn();
  return {
    SIGNALS: { writeDataPoint },
    points: () => writeDataPoint.mock.calls.map(([{ blobs }]) => blobs.slice(0, 2)),
    last: () => writeDataPoint.mock.lastCall?.[0],
  };
};
const contact = {
  requestId: "11111111-1111-4111-8111-111111111111",
  clientId: "22222222-2222-4222-8222-222222222222",
  source: "main-web",
  app: "other",
  category: "question",
  message: "これは秘密の問い合わせ本文です。",
  email: "reader@example.com",
  submittedAt: new Date().toISOString(),
  website: "",
};

it("tells a contact that was lost from one that was refused", async () => {
  const s = signals();
  const post = (
    body: string,
    verifyTurnstile = async () => ({ ok: true }) as { ok: boolean; errorCodes?: string[] },
    submitContact = vi.fn(async () => {
      throw new Error("down");
    }),
  ) =>
    createApp({ rateLimit: async () => true, verifyTurnstile }).request(
      "/api/v1/support",
      { method: "POST", body, headers: { "content-type": "application/json" } },
      {
        MAIN_SITE_ORIGIN: "https://tmkch.io",
        TURNSTILE_SECRET_KEY: "test",
        INQUIRY: { submitContact },
        SIGNALS: s.SIGNALS,
      },
    );
  expect((await post("{")).status).toBe(400);
  expect((await post(JSON.stringify(contact))).status).toBe(502);
  const refused = async () => ({ ok: false, errorCodes: ["invalid-input-response"] });
  const unreachable = async () => ({ ok: false, errorCodes: ["timeout"] });
  expect((await post(JSON.stringify(contact), refused)).status).toBe(403);
  expect((await post(JSON.stringify(contact), unreachable)).status).toBe(403);
  expect(s.points()).toEqual([
    ["contact", "rejected"],
    ["contact", "failed"],
    ["contact", "rejected"],
    ["contact", "failed"],
  ]);
  expect(JSON.stringify(s.last())).not.toMatch(/秘密|reader|1111/);
});

it("counts a report by its answer", async () => {
  const s = signals();
  const answer = await createApp().request(
    "/remeet/v1/reports",
    { method: "POST", body: new FormData() },
    { SIGNALS: s.SIGNALS },
  );
  expect(answer.status).toBe(400);
  expect(s.points()).toEqual([["report", "rejected"]]);
});

it("says how long the oldest report has waited", async () => {
  const { REMEET_REPORTS_BUCKET: bucket } = workerEnv as unknown as {
    REMEET_REPORTS_BUCKET: R2Bucket;
  };
  const s = signals();
  const bindings = {
    REMEET_REPORTS_BUCKET: bucket,
    INQUIRY: {},
    SIGNALS: s.SIGNALS,
  } as unknown as ReportOutboxBindings;
  await measureReportOutbox(bindings);
  expect(s.last().doubles).toEqual([0, 0, 0]);
  await bucket.put("report-outbox/waiting.json", "{}");
  await measureReportOutbox(bindings, Date.now() + 40 * 60_000);
  const [oldest, waiting] = s.last().doubles;
  expect(waiting).toBe(1);
  expect(Math.round(oldest / 60)).toBe(40);
  await bucket.delete("report-outbox/waiting.json");
});

it("never stops a request", () => {
  const broken = {
    SIGNALS: {
      writeDataPoint: () => {
        throw new Error("quota");
      },
    },
  };
  expect(() => recordIntake(broken, "contact", 200, 0)).not.toThrow();
  expect(() => recordIntake(undefined, "contact", 200, 0)).not.toThrow();
});
