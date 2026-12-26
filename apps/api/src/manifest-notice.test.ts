import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./services/remeet/moderation-service", async (original) => ({
  ...(await original<object>()),
  daysUntilManifestExpiry: async () => 12,
}));

import worker from "./index";

/** Enough of D1 for the nightly clean-up, which runs first. */
const statement = {
  bind: () => statement,
  run: async () => ({ meta: { changes: 0 } }),
  first: async () => null,
  all: async () => ({ results: [] }),
};

const run = async (publish?: () => Promise<{ status: string }>) => {
  const hub = publish && { publish: vi.fn(publish) };
  const mail = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ id: "mail-1" }));
  await worker.scheduled({ cron: "17 3 * * *" }, {
    REMEET_INVITES_DB: { prepare: () => statement, batch: async () => [] },
    RESEND_API_KEY: "key",
    SUPPORT_TO_EMAIL: "operator@example.com",
    SUPPORT_FROM_EMAIL: "Support <from@example.com>",
    ...(hub ? { NOTIFICATION_HUB: hub } : {}),
  } as never);
  return { hub, mail };
};

describe("the manifest expiry notice", () => {
  afterEach(() => vi.restoreAllMocks());

  it("goes to the notification hub and is not mailed as well", async () => {
    const { hub, mail } = await run(async () => ({ status: "accepted" }));
    expect(hub?.publish).toHaveBeenCalledExactlyOnceWith(
      "tomokichi-api",
      expect.objectContaining({
        id: expect.stringMatching(/^remeet-moderation-expiry-\d{4}-\d{2}-\d{2}$/),
        kind: "moderation.manifest_expiring",
        title: "【Remeet・要対応】署名済みマニフェストの期限まで残り 12 日",
        requiresAction: true,
      }),
    );
    expect(JSON.stringify(hub?.publish.mock.calls)).not.toContain("operator@example.com");
    expect(mail).not.toHaveBeenCalled();
  });

  it("is mailed when the hub refuses it, cannot be reached or is not bound", async () => {
    const refused = await run(async () => ({ status: "ignored" }));
    expect(refused.mail).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
    const down = await run(async () => {
      throw new Error("down");
    });
    expect(down.mail).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
    expect((await run()).mail).toHaveBeenCalledTimes(1);
  });
});
