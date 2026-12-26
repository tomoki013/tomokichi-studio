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
  await worker.scheduled({ scheduledTime: Date.UTC(2026, 0, 1, 3, 15) }, {
    REMEET_INVITES_DB: { prepare: () => statement, batch: async () => [] },
    ...(hub ? { NOTIFICATION_HUB: hub } : {}),
  } as never);
  return { hub, mail };
};

describe("the manifest expiry notice", () => {
  afterEach(() => vi.restoreAllMocks());

  it("goes to the notification hub", async () => {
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
    expect(mail).not.toHaveBeenCalled();
  });

  it("is only logged when the hub does not take it, and never mailed", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const down = async () => {
      throw new Error("down");
    };
    for (const publish of [async () => ({ status: "ignored" }), down, undefined])
      expect((await run(publish)).mail).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(3);
  });
});
