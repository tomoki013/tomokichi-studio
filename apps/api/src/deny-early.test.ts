import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./index";

/**
 * Unknown paths and callers without the client key are what scanners send. Each
 * already costs one Worker invocation of the quota all services share; none may
 * go on to cost a D1 query, an R2 read, a call to another Worker or a fetch.
 * Any use of a binding fails these tests.
 */
const touched: string[] = [];
const trap = (binding: string) =>
  new Proxy(
    {},
    {
      get(_target, member) {
        touched.push(`${binding}.${String(member)}`);
        throw new Error(`${binding} was used`);
      },
    },
  );

const env = {
  REMEET_INVITE_CLIENT_KEY: "client-key-for-tests",
  REMEET_INVITES_DB: trap("REMEET_INVITES_DB"),
  REMEET_REPORTS_BUCKET: trap("REMEET_REPORTS_BUCKET"),
  INQUIRY: trap("INQUIRY"),
  REMEET_INVITE_CREATE_LIMITER: trap("REMEET_INVITE_CREATE_LIMITER"),
  REMEET_INVITE_RESOLVE_LIMITER: trap("REMEET_INVITE_RESOLVE_LIMITER"),
  REMEET_REPORT_LIMITER: trap("REMEET_REPORT_LIMITER"),
} as never;

afterEach(() => {
  touched.length = 0;
  vi.unstubAllGlobals();
});

describe("requests that are refused before any storage or outbound call", () => {
  it.each([
    ["GET", "/", 404],
    ["GET", "/.env", 404],
    ["GET", "/config.json", 404],
    ["GET", "/remeet/v1/nope", 404],
    ["GET", "/remeet/v1/invites", 404],
    ["POST", "/remeet/v1/invites", 403],
    ["POST", "/remeet/v1/invites/resolve", 403],
    ["POST", "/remeet/v1/invites/preview", 403],
    ["POST", "/remeet/v1/invites/revoke", 403],
    ["POST", "/remeet/v1/reports", 403],
    ["PUT", "/remeet/v1/moderation/manifest", 403],
  ])("%s %s → %i", async (method, path, status) => {
    const fetched = vi.fn(() => Promise.reject(new Error("no outbound requests")));
    vi.stubGlobal("fetch", fetched);
    const response = await createApp().request(path, { method }, env);
    expect(response.status).toBe(status);
    expect(touched).toEqual([]);
    expect(fetched).not.toHaveBeenCalled();
  });
});
