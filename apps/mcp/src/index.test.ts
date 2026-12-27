import { describe, expect, it, vi } from "vitest";
import worker, { type Env } from "./index";
import { apps, news } from "./sources";

const journal = {
  journal: [
    {
      slug: "launching",
      locale: "ja",
      title: "公開しました",
      date: "2026-08-01",
      category: "making",
      summary: "s",
      products: ["yohaku"],
    },
  ],
};

const env: Env = {
  MAIN: {
    async fetch(request) {
      expect(new URL(request.url).pathname).toBe("/agent/journal.json");
      return Response.json(journal);
    },
  },
};

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const response = await worker.fetch(
    new Request("https://mcp.tmkch.io/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Origin: "https://yohaku.tmkch.io",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    }),
    env,
  );
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("https://yohaku.tmkch.io");
  return (await response.json()).result.structuredContent;
};

describe("tomokichi-mcp with the sites' real sources", () => {
  it("bundles every app from tmkch.io and the news of each brand site", () => {
    expect(apps.length).toBeGreaterThan(0);
    for (const slug of Object.keys(news)) expect(apps.some((app) => app.slug === slug)).toBe(true);
    for (const app of Object.values(news)) {
      for (const post of [...app.ja, ...app.en])
        expect(post.datetime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("answers list_apps, get_app and list_news across sites", async () => {
    const { apps: listed } = await call("list_apps", { status: "released" });
    expect(listed.length).toBeGreaterThan(0);
    const { app } = await call("get_app", { slug: "yohaku" });
    expect(app.news[0].url).toMatch(/^https:\/\/yohaku\.tmkch\.io\/ja\/news\/[a-z0-9-]+\/$/);
    expect(app.journal).toEqual([
      { title: "公開しました", date: "2026-08-01", url: "https://tmkch.io/ja/journal/launching/" },
    ]);
    const { news: posts } = await call("list_news", { limit: 50 });
    expect(new Set(posts.map((post: { app: string }) => post.app)).size).toBeGreaterThan(1);
  });

  it("refuses above the rate, readably for a site, and logs tools without arguments", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const send = (limiter: Env["MCP_LIMITER"]) =>
      worker.fetch(
        new Request("https://mcp.tmkch.io/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            Origin: "https://tmkch.io",
            "CF-Connecting-IP": "192.0.2.1",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "get_app", arguments: { slug: "yohaku" } },
          }),
        }),
        { ...env, MCP_LIMITER: limiter },
      );
    const limit = vi.fn(async () => ({ success: false }));
    const refused = await send({ limit });
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBe("60");
    expect(refused.headers.get("Access-Control-Allow-Origin")).toBe("https://tmkch.io");
    expect(limit).toHaveBeenCalledWith({ key: "192.0.2.1" });
    expect(log).not.toHaveBeenCalled();

    // Public reads outlive a failing limiter.
    const served = await send({ limit: () => Promise.reject(new Error("down")) });
    expect(served.status).toBe(200);
    expect(log.mock.calls).toEqual([['{"event":"mcp.tool","tool":"get_app","ok":true}']]);
    log.mockRestore();
  });

  it("serves a health check and keeps search engines out", async () => {
    const health = await worker.fetch(new Request("https://mcp.tmkch.io/health"), env);
    expect(health.status).toBe(200);
    expect(await health.text()).toContain('"status":"ok"');
    const robots = await worker.fetch(new Request("https://mcp.tmkch.io/robots.txt"), env);
    expect(await robots.text()).toContain("Disallow: /");
    expect((await worker.fetch(new Request("https://mcp.tmkch.io/x"), env)).status).toBe(404);
  });
});

describe("requests that are refused before the journal is fetched", () => {
  const unused: Env = {
    MAIN: {
      fetch: () => Promise.reject(new Error("tmkch.io must not be asked")),
    },
  };

  it.each([
    ["GET", "/.env", 404],
    ["GET", "/config.json", 404],
    ["POST", "/nope", 404],
    ["GET", "/mcp", 405],
  ])("%s %s → %i", async (method, path, status) => {
    const fetch = vi.spyOn(unused.MAIN, "fetch");
    const response = await worker.fetch(
      new Request(`https://mcp.tmkch.io${path}`, { method }),
      unused,
    );
    expect(response.status).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });
});
