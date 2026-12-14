import { describe, expect, it } from "vitest";
import { apps, orderedApps } from "../../data/apps";
import { pagePath } from "../../scripts/webmcp";
import type { JournalSummary } from "./catalog";
import { handleMcp } from "./mcp";
import { type AgentData, agentTools, invokeTool } from "./tools";

const journal: JournalSummary[] = [
  {
    slug: "older",
    locale: "ja",
    title: "古い記事",
    date: "2026-01-01",
    category: "making",
    summary: "s",
    products: ["remeet"],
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
  {
    slug: "newer",
    locale: "en",
    title: "Newer",
    date: "2026-03-01",
    category: "thought",
    summary: "s",
    products: [],
  },
];

const data: AgentData = { apps, journal: async () => journal };

async function call(name: string, args?: unknown) {
  const result = await invokeTool(name, args, data);
  if (!result.ok) throw new Error(result.error.message);
  // biome-ignore lint/suspicious/noExplicitAny: tests read into the JSON the tools return.
  return result.output as Record<string, any>;
}

describe("agent tools", () => {
  it("lists every app in Products order, in the asked language", async () => {
    const { apps: listed } = await call("list_apps", { locale: "en" });
    expect(listed.map((app: { slug: string }) => app.slug)).toEqual(
      orderedApps.map((app) => app.slug),
    );
    const remeet = listed.find((app: { slug: string }) => app.slug === "remeet");
    expect(remeet.tagline).toBe(apps.find((app) => app.slug === "remeet")?.tagline.en);
    expect(remeet.pageUrl).toBe("https://tmkch.io/products/#remeet");
  });

  it("filters by status and keeps internal fields out", async () => {
    const { apps: released } = await call("list_apps", { status: "released" });
    expect(released.length).toBeGreaterThan(0);
    for (const app of released) {
      expect(app.status).toBe("released");
      expect(app).not.toHaveProperty("iconClass");
      expect(app).not.toHaveProperty("order");
    }
  });

  it("returns one app with its detail, support link and journal", async () => {
    const { app } = await call("get_app", { slug: "remeet" });
    expect(app.description).toBe(apps.find((item) => item.slug === "remeet")?.description.ja);
    expect(app.supportUrl).toBe("https://tmkch.io/ja/support?app=remeet");
    expect(app.journal).toEqual([
      { title: "古い記事", date: "2026-01-01", url: "https://tmkch.io/ja/journal/older/" },
    ]);
  });

  it("lists journal entries newest first with filters and a limit", async () => {
    const all = await call("list_journal_entries", {});
    expect(all.entries.map((entry: { slug: string }) => entry.slug)).toEqual(["newer", "older"]);
    const byProduct = await call("list_journal_entries", { product: "remeet" });
    expect(byProduct.entries).toHaveLength(1);
    const limited = await call("list_journal_entries", { locale: "en", limit: 1 });
    expect(limited.entries[0].url).toBe("https://tmkch.io/journal/newer/");
  });

  it("rejects bad input and unknown apps without throwing", async () => {
    for (const [name, args] of [
      ["list_apps", { status: "secret" }],
      ["list_apps", { extra: 1 }],
      ["get_app", {}],
      ["get_app", { slug: "../etc" }],
      ["list_journal_entries", { limit: 500 }],
    ] as const) {
      const result = await invokeTool(name, args, data);
      expect(result).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    }
    expect(await invokeTool("get_app", { slug: "nope" }, data)).toMatchObject({
      ok: false,
      error: { code: "not_found" },
    });
  });

  it("declares every tool as read-only", () => {
    expect(agentTools.map((tool) => tool.name)).toEqual([
      "list_apps",
      "get_app",
      "list_journal_entries",
    ]);
    for (const tool of agentTools) expect(tool.annotations.readOnlyHint).toBe(true);
  });
});

const rpc = (body: unknown, headers: Record<string, string> = {}) =>
  handleMcp(
    new Request("https://tmkch.io/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    data,
  );

describe("/mcp", () => {
  it("initializes and lists the tools", async () => {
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
    expect((await list.json()).result.tools).toHaveLength(3);
  });

  it("calls a tool and returns structured content", async () => {
    const response = await rpc({
      jsonrpc: "2.0",
      id: "a",
      method: "tools/call",
      params: { name: "get_app", arguments: { slug: "yohaku", locale: "en" } },
    });
    const { result } = await response.json();
    expect(result.isError).toBe(false);
    expect(result.structuredContent.app.slug).toBe("yohaku");
  });

  it("answers notifications with 202 and unknown methods with an error", async () => {
    expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    expect(
      (await (await rpc({ jsonrpc: "2.0", id: 3, method: "resources/list" })).json()).error.code,
    ).toBe(-32601);
  });

  it("refuses other sites' pages, GET, and wrong headers", async () => {
    expect(
      (await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { Origin: "https://evil.example" }))
        .status,
    ).toBe(403);
    expect(
      (await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { Origin: "https://tmkch.io" })).status,
    ).toBe(200);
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
    const get = await handleMcp(new Request("https://tmkch.io/mcp"), data);
    expect(get.status).toBe(405);
  });
});

describe("WebMCP open_page", () => {
  it("opens only the site's own pages", () => {
    expect(pagePath({ path: "/products", anchor: "remeet" })).toBe("/products#remeet");
    expect(pagePath({ path: "/ja/journal/older" })).toBe("/ja/journal/older");
    expect(pagePath({ path: "/" })).toBe("/");
    for (const path of [
      "https://evil.example",
      "//evil.example",
      "/agent/journal.json",
      "/products?x=1",
      "/mcp",
    ])
      expect(pagePath({ path })).toBeUndefined();
    expect(pagePath({ path: "/products", anchor: "<x>" })).toBeUndefined();
  });
});
