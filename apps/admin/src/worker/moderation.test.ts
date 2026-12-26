import { describe, expect, it, vi } from "vitest";
import { handle } from "./index";

const ORIGIN = "https://admin.tmkch.io";
const jwt = `h.${btoa(JSON.stringify({ sub: "person-1" }))}.s`;
const all = ["moderation:read", "moderation:review", "moderation:reply", "moderation:decide"];

function setup(permissions = all, session = 200) {
  const ok = (value: unknown) => vi.fn(async (_input: object) => ({ ok: true, value }));
  const desk = {
    list: ok({ items: [{ id: "r1", project: "remeet" }], total: 1 }),
    get: ok({ id: "r1" }),
    conversation: ok([]),
    move: ok({ id: "r1" }),
    note: ok({ id: "r1" }),
    message: ok({ id: "r1" }),
    prepareDecision: ok({ id: "d1" }),
    completeDecision: ok({ id: "r1" }),
    decideAppeal: ok({ id: "r1" }),
    fetch: vi.fn(
      async (_request: Request) =>
        new Response("bytes", { headers: { "Content-Type": "image/png" } }),
    ),
  };
  const gateway = vi.fn(async (_request: Request) =>
    Response.json({ ok: session === 200, data: { permissions } }, { status: session }),
  );
  const env = { ASSETS: { fetch: vi.fn() }, GATEWAY: { fetch: gateway }, MODERATION: desk };
  const send = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
    handle(
      new Request(`${ORIGIN}/api/moderation/reports/${path}`, {
        headers: { "Cf-Access-Jwt-Assertion": jwt, Origin: ORIGIN, ...headers },
        ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }),
      }),
      env as never,
    );
  return { desk, gateway, send };
}

describe("the moderation platform behind the console", () => {
  it("finds a report by the number of its ticket", async () => {
    const { desk, send } = setup();
    const response = await send("TK-1000001");
    expect(await response.json()).toEqual({ ok: true, data: { id: "r1" } });
    expect(desk.list).toHaveBeenCalledWith({ text: "TK-1000001", limit: 1 });
    expect(desk.get).toHaveBeenCalledWith({ project: "remeet", reportId: "r1" });
  });

  it("acts as the person the gateway let in, on the report of the address", async () => {
    const { desk, send } = setup();
    await send("remeet/r1/move", {
      to: "closed",
      revision: 1,
      project: "zakkary",
      reportId: "other",
      operator: { id: "someone" },
    });
    expect(desk.move).toHaveBeenCalledWith({
      to: "closed",
      revision: 1,
      project: "remeet",
      reportId: "r1",
      operator: { id: "person-1" },
    });
  });

  it("asks nobody but the gateway who it is", async () => {
    const { desk, send, gateway } = setup(all, 401);
    expect((await send("r1")).status).toBe(401);
    expect(desk.list).not.toHaveBeenCalled();
    expect((await send("r1", undefined, { "Cf-Access-Jwt-Assertion": "" })).status).toBe(401);
    expect(gateway).toHaveBeenCalledTimes(1);
  });

  it("keeps a decision from someone who may only review", async () => {
    const { desk, send } = setup(["moderation:read", "moderation:review"]);
    expect((await send("remeet/r1/move", { to: "reviewing", revision: 0 })).status).toBe(200);
    for (const path of ["move", "appeals", "messages", "decision/prepare", "decision/complete"])
      expect((await send(`remeet/r1/${path}`, { to: "closed" })).status).toBe(403);
    expect(desk.move).toHaveBeenCalledTimes(1);
    expect((await setup([]).send("r1")).status).toBe(403);
  });

  it("refuses another site and an unknown action", async () => {
    const { desk, gateway, send } = setup();
    const foreign = await send("remeet/r1/move", {}, { Origin: "https://evil.example.com" });
    expect(foreign.status).toBe(403);
    expect(gateway).not.toHaveBeenCalled();
    for (const path of ["remeet/r1/toString", "remeet/r1/move/x/y", "remeet/r1"])
      expect((await send(path, {})).status).toBe(404);
    expect(desk.move).not.toHaveBeenCalled();
  });

  it("answers a refusal as one, and a broken platform without its words", async () => {
    const { desk, send } = setup();
    desk.move.mockResolvedValueOnce({
      ok: false,
      error: { code: "CONFLICT", message: "更新されています。" },
    } as never);
    expect((await send("remeet/r1/move", { to: "closed" })).status).toBe(409);
    desk.get.mockRejectedValueOnce(new Error("secret words"));
    const broken = await send("r1");
    expect(broken.status).toBe(500);
    expect(await broken.text()).not.toContain("secret");
  });

  it("shows pictures only, and never as a page", async () => {
    const { desk, send } = setup();
    const picture = await send("remeet/r1/evidence/abc");
    expect(picture.headers.get("Content-Type")).toBe("image/png");
    expect(picture.headers.get("Content-Security-Policy")).toContain("sandbox");
    desk.fetch.mockResolvedValueOnce(
      new Response("<script>", { headers: { "Content-Type": "text/html" } }),
    );
    const page = await send("remeet/r1/evidence/abc");
    expect(page.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(page.headers.get("Content-Disposition")).toBe("attachment");
  });
});
