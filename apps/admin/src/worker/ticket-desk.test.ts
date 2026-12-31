import { describe, expect, it, vi } from "vitest";
import { handle } from "./index";

const ORIGIN = "https://admin.tmkch.io";
const jwt = `h.${btoa(JSON.stringify({ sub: "person-1" }))}.s`;

function setup(permissions = ["tickets:read", "tickets:operate"], session = 200) {
  const serve = vi.fn(async (_request: Request, _visit: object) => new Response("desk"));
  const env = {
    ASSETS: { fetch: vi.fn() },
    GATEWAY: {
      fetch: vi.fn(async () => Response.json({ data: { permissions } }, { status: session })),
    },
    TICKET_DESK: { serve },
  };
  const send = (path: string, init: RequestInit = {}, on: object = env) =>
    handle(
      new Request(`${ORIGIN}${path}`, { headers: { "Cf-Access-Jwt-Assertion": jwt }, ...init }),
      on as never,
    );
  return { env, serve, send };
}

describe("the ticket platform's console behind this admin", () => {
  it("is shown as the person the gateway let in", async () => {
    const { serve, send } = setup();
    expect(await (await send("/ticket-desk/")).text()).toBe("desk");
    expect(serve.mock.calls[0]?.[1]).toEqual({
      base: "/ticket-desk",
      operator: { id: "person-1" },
      readOnly: false,
      home: "/",
    });
  });

  it("lets somebody who may only look do just that", async () => {
    const { serve, send } = setup(["tickets:read"]);
    await send("/ticket-desk/");
    expect(serve.mock.calls[0]?.[1]).toMatchObject({ readOnly: true });
  });

  it("asks nothing for anybody else, or for another site", async () => {
    const { serve, send } = setup();
    expect((await setup([]).send("/ticket-desk/")).status).toBe(403);
    expect((await setup([], 401).send("/ticket-desk/")).status).toBe(401);
    expect((await send("/ticket-desk/", { headers: {} })).status).toBe(401);
    const post = (origin: string) =>
      send("/ticket-desk/api/list", {
        method: "POST",
        body: "{}",
        headers: { "Cf-Access-Jwt-Assertion": jwt, ...(origin ? { Origin: origin } : {}) },
      });
    expect((await post("https://evil.example")).status).toBe(403);
    expect((await post("")).status).toBe(403);
    expect(serve).not.toHaveBeenCalled();
    expect((await post(ORIGIN)).status).toBe(200);
  });

  it("says so when the platform is not there", async () => {
    const { env, serve, send } = setup();
    expect((await send("/ticket-desk/", {}, { ...env, TICKET_DESK: undefined })).status).toBe(500);
    serve.mockRejectedValueOnce(new Error("down"));
    expect((await send("/ticket-desk/")).status).toBe(500);
  });
});
