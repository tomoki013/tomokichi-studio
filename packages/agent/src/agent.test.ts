import { agentTools } from "@tomokichi/app-site/agent-tools";
import { pageUrl } from "@tomokichi/app-site/webmcp";
import { describe, expect, it } from "vitest";
import { handleMcp, isSiteOrigin } from "./mcp";
import { invokeTool } from "./tools";
import type { AgentApp, AgentData, JournalSummary } from "./types";

const text = (value: string) => ({ ja: `${value}（ja）`, en: value });

const apps: AgentApp[] = [
  {
    slug: "yohaku",
    name: "Yohaku",
    tagline: text("Leave room"),
    description: text("Description"),
    concept: text("Concept"),
    origin: text("Origin"),
    status: "released",
    platform: ["iPhone"],
    detail: {
      highlights: { ja: ["余白"], en: ["Room"] },
      pricing: text("Free"),
      requirements: text("iOS 17"),
      privacy: text("On device"),
    },
    url: "https://yohaku.tmkch.io",
    appStoreUrl: "https://apps.apple.com/app/id1",
    order: 2,
  },
  {
    slug: "remeet",
    name: "Remeet",
    tagline: text("Wait together"),
    description: text("Description"),
    concept: text("Concept"),
    origin: text("Origin"),
    status: "developing",
    platform: ["iPhone"],
    order: 1,
  },
];

const post = (id: string, datetime: string) => ({
  id,
  datetime,
  badge: "Update",
  title: `Post ${id}`,
  summary: "Summary",
  body: ["Body"],
});

const news = {
  yohaku: { ja: [post("released", "2026-08-17")], en: [post("released", "2026-08-17")] },
  remeet: { ja: [post("site-launch", "2026-09-01")], en: [] },
};

const journal: JournalSummary[] = [
  {
    slug: "older",
    locale: "ja",
    title: "古い記事",
    date: "2026-01-01",
    category: "making",
    summary: "s",
    products: ["yohaku"],
  },
  {
    slug: "newer",
    locale: "ja",
    title: "新しい記事",
    date: "2026-03-01",
    category: "thought",
    summary: "s",
    products: [],
  },
];

const data: AgentData = { apps, news, journal: async () => journal };

async function call(name: string, args?: unknown) {
  const result = await invokeTool(name, args, data);
  if (!result.ok) throw new Error(result.error.message);
  // biome-ignore lint/suspicious/noExplicitAny: tests read into the JSON the tools return.
  return result.output as Record<string, any>;
}

describe("agent tools", () => {
  it("lists apps in Products order, in the asked language, without internal fields", async () => {
    const { apps: listed } = await call("list_apps", { locale: "en" });
    expect(listed.map((app: { slug: string }) => app.slug)).toEqual(["remeet", "yohaku"]);
    expect(listed[1]).toMatchObject({
      tagline: "Leave room",
      pageUrl: "https://tmkch.io/products/#yohaku",
      siteUrl: "https://yohaku.tmkch.io",
    });
    expect(listed[1]).not.toHaveProperty("order");
    const { apps: released } = await call("list_apps", { status: "released" });
    expect(released.map((app: { slug: string }) => app.slug)).toEqual(["yohaku"]);
  });

  it("returns one app with detail, support link, its site's news and journal", async () => {
    const { app } = await call("get_app", { slug: "yohaku" });
    expect(app).toMatchObject({
      description: "Description（ja）",
      pricing: "Free（ja）",
      supportUrl: "https://tmkch.io/ja/support?app=yohaku",
      news: [{ title: "Post released", url: "https://yohaku.tmkch.io/ja/news/released/" }],
      journal: [{ title: "古い記事", url: "https://tmkch.io/ja/journal/older/" }],
    });
  });

  it("still answers get_app when the journal cannot be read", async () => {
    const offline: AgentData = { ...data, journal: () => Promise.reject(new Error("down")) };
    const result = await invokeTool("get_app", { slug: "yohaku" }, offline);
    expect(result).toMatchObject({ ok: true, output: { app: { slug: "yohaku", journal: [] } } });
    expect(await invokeTool("list_journal_entries", {}, offline)).toMatchObject({
      ok: false,
      error: { code: "unavailable" },
    });
  });

  it("lists news across app sites newest first, and reads one post", async () => {
    const { news: all } = await call("list_news", {});
    expect(all.map((item: { app: string }) => item.app)).toEqual(["remeet", "yohaku"]);
    expect(all[0].url).toBe("https://remeet.tmkch.io/ja/news/site-launch/");
    const { news: en } = await call("list_news", { locale: "en", app: "yohaku", limit: 1 });
    expect(en).toHaveLength(1);
    const { post: full } = await call("get_news", { app: "yohaku", id: "released", locale: "en" });
    expect(full.body).toEqual(["Body"]);
    expect(full.url).toBe("https://yohaku.tmkch.io/news/released/");
  });

  it("lists journal entries newest first with filters", async () => {
    const { entries } = await call("list_journal_entries", {});
    expect(entries.map((entry: { slug: string }) => entry.slug)).toEqual(["newer", "older"]);
    const { entries: about } = await call("list_journal_entries", { product: "yohaku" });
    expect(about).toHaveLength(1);
  });

  it("rejects bad input and reports what is missing without throwing", async () => {
    for (const [name, args] of [
      ["list_apps", { status: "secret" }],
      ["list_apps", { extra: 1 }],
      ["get_app", {}],
      ["get_app", { slug: "../etc" }],
      ["get_news", { app: "yohaku" }],
      ["list_news", { limit: 500 }],
    ] as const) {
      expect(await invokeTool(name, args, data)).toMatchObject({
        ok: false,
        error: { code: "invalid_input" },
      });
    }
    expect(await invokeTool("get_app", { slug: "nope" }, data)).toMatchObject({
      error: { code: "not_found" },
    });
    expect(await invokeTool("get_news", { app: "yohaku", id: "nope" }, data)).toMatchObject({
      error: { code: "not_found" },
    });
  });

  it("declares every tool read-only", () => {
    expect(agentTools.map((tool) => tool.name)).toEqual([
      "list_apps",
      "get_app",
      "list_news",
      "get_news",
      "list_journal_entries",
    ]);
    for (const tool of agentTools) expect(tool.annotations.readOnlyHint).toBe(true);
  });
});

const rpc = (body: unknown, headers: Record<string, string> = {}, method = "POST") =>
  handleMcp(
    new Request("https://mcp.tmkch.io/mcp", {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...headers,
      },
      ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
    }),
    data,
  );

describe("mcp.tmkch.io/mcp", () => {
  it("initializes, lists and calls tools", async () => {
    const init = await rpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "t", version: "1" },
      },
    });
    expect((await init.json()).result).toMatchObject({
      protocolVersion: "2025-06-18",
      serverInfo: { name: "Tomokichi Studio" },
    });
    const list = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    expect((await list.json()).result.tools).toHaveLength(5);
    const called = await rpc({
      jsonrpc: "2.0",
      id: "a",
      method: "tools/call",
      params: { name: "list_news", arguments: { locale: "en" } },
    });
    const { result } = await called.json();
    expect(result.isError).toBe(false);
    expect(result.structuredContent.news).toHaveLength(1);
  });

  it("answers notifications with 202 and unknown methods with an error", async () => {
    expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    const unknown = await rpc({ jsonrpc: "2.0", id: 3, method: "resources/list" });
    expect((await unknown.json()).error.code).toBe(-32601);
  });

  it("lets every Tomokichi site call it from the browser, and no other site", async () => {
    for (const origin of [
      "https://tmkch.io",
      "https://yohaku.tmkch.io",
      "https://tomokichi-yohaku.tomoki-ttttt.workers.dev",
      "http://localhost:4321",
    ]) {
      const response = await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { Origin: origin });
      expect(response.status).toBe(200);
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe(origin);
    }
    for (const origin of [
      "https://evil.example",
      "https://tmkch.io.evil.example",
      "https://a.b.tmkch.io",
      "http://tmkch.io",
      "https://other.tomoki-ttttt.workers.dev",
    ])
      expect(isSiteOrigin(origin)).toBe(false);
    const foreign = await rpc(
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { Origin: "https://evil.example" },
    );
    expect(foreign.status).toBe(403);
    expect(foreign.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("answers the CORS preflight and refuses GET and wrong headers", async () => {
    const preflight = await rpc(undefined, { Origin: "https://remeet.tmkch.io" }, "OPTIONS");
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Headers")).toContain("MCP-Protocol-Version");
    expect((await rpc(undefined, {}, "GET")).status).toBe(405);
    expect(
      (await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { Accept: "application/json" })).status,
    ).toBe(406);
    expect(
      (
        await rpc(
          { jsonrpc: "2.0", id: 1, method: "ping" },
          { "MCP-Protocol-Version": "1999-01-01" },
        )
      ).status,
    ).toBe(400);
  });
});

describe("WebMCP open_page", () => {
  const here = "https://yohaku.tmkch.io";
  it("opens pages on this site, tmkch.io, or an app's site", () => {
    expect(pageUrl({ path: "/news" }, here)).toBe("https://yohaku.tmkch.io/news");
    expect(pageUrl({ site: "main", path: "/products", anchor: "yohaku" }, here)).toBe(
      "https://tmkch.io/products#yohaku",
    );
    expect(pageUrl({ site: "remeet", path: "/ja/" }, here)).toBe("https://remeet.tmkch.io/ja/");
    expect(pageUrl({ site: "main", path: "/" }, here)).toBe("https://tmkch.io/");
  });

  it("refuses files, queries, other hosts and unknown sites", () => {
    for (const input of [
      { path: "https://evil.example" },
      { path: "//evil.example" },
      { path: "/agent/journal.json" },
      { path: "/products?x=1" },
      { path: "/products", anchor: "<x>" },
      { site: "evil", path: "/" },
      { site: "__proto__", path: "/" },
    ])
      expect(pageUrl(input, here)).toBeUndefined();
  });
});
