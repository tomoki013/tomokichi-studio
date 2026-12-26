import { beforeEach, describe, expect, it, vi } from "vitest";

const retryReportOutbox = vi.hoisted(() => vi.fn());
const cleanUpExpiredInvites = vi.hoisted(() => vi.fn());
const daysUntilManifestExpiry = vi.hoisted(() => vi.fn());
vi.mock("./services/remeet/report-outbox", async (original) => ({
  ...(await original<object>()),
  retryReportOutbox,
}));
vi.mock("./services/remeet/invite-service", async (original) => ({
  ...(await original<object>()),
  cleanUpExpiredInvites,
}));
vi.mock("./services/remeet/moderation-service", async (original) => ({
  ...(await original<object>()),
  daysUntilManifestExpiry,
}));

import config from "../cloudflare.config";
import worker from "./index";

const env = { REMEET_INVITES_DB: {} } as never;
const run = (time: number) => worker.scheduled({ scheduledTime: time }, env);
const night = Date.UTC(2026, 0, 1, 3, 15);

describe("the one schedule", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    daysUntilManifestExpiry.mockResolvedValue(300);
  });

  it("is what the clock below assumes", () => {
    expect(JSON.stringify(config)).toContain('"*/5 * * * *"');
    expect(JSON.stringify(config).match(/"schedule":/g)).toHaveLength(1);
  });

  it("retries the outbox on every run of a day and does the nightly work once", async () => {
    for (let tick = 0; tick < 288; tick++) await run(Date.UTC(2026, 0, 1) + tick * 300_000);
    expect(retryReportOutbox).toHaveBeenCalledTimes(288);
    expect(cleanUpExpiredInvites).toHaveBeenCalledTimes(1);
    expect(daysUntilManifestExpiry).toHaveBeenCalledTimes(1);
  });

  it("does the nightly work although the outbox fails, and reports the failure", async () => {
    retryReportOutbox.mockRejectedValue(new Error("outbox"));
    await expect(run(night)).rejects.toThrow("outbox");
    expect(cleanUpExpiredInvites).toHaveBeenCalledTimes(1);
  });

  it("retries the outbox although the nightly work fails", async () => {
    cleanUpExpiredInvites.mockRejectedValue(new Error("sweep"));
    await expect(run(night)).rejects.toThrow("sweep");
    expect(retryReportOutbox).toHaveBeenCalledTimes(1);
  });
});
