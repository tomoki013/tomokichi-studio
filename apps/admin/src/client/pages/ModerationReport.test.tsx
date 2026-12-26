import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { ModerationReport } from "./ModerationReport";

afterEach(() => vi.unstubAllGlobals());

function setup(overrides: Record<string, unknown> = {}) {
  const writes: Array<{ url: string; body: Record<string, unknown> }> = [];
  let fail = false;
  const report = {
    id: "r1",
    project: "orbit",
    externalId: "ext-1",
    ticketNumber: "TK-1000001",
    targetType: "wish",
    targetId: "wish-1",
    contextId: null,
    reason: "spam",
    priority: "normal",
    status: "reviewing",
    revision: 3,
    detail: "補足です",
    snapshot: "<b>本文</b>",
    contactable: true,
    resolution: null,
    resolutionNote: null,
    signedDecisions: false,
    allowedStatuses: ["actioned", "closed"],
    reportedAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    events: [],
    evidence: [],
    appeals: [],
    author: null,
    ...overrides,
  };
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    const reply = (data: unknown, status = 200) =>
      new Response(
        JSON.stringify(
          status === 200
            ? { ok: true, data }
            : { ok: false, error: { code: "INTERNAL_ERROR", message: "失敗" } },
        ),
        { status },
      );
    if (url.endsWith("/api/session"))
      return reply({
        permissions: ["moderation:review", "moderation:reply", "moderation:decide"],
      });
    if (url.endsWith("/conversation")) return reply([]);
    if (init?.method === "POST") {
      writes.push({ url, body: JSON.parse(String(init.body)) });
      if (fail) return reply(null, 500);
    }
    return reply(report);
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <ModerationReport reference="TK-1000001" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { writes, failing: (value: boolean) => (fail = value) };
}

it("shows what was reported as text and finishes it with its revision", async () => {
  const { writes } = setup();
  expect(await screen.findByText("<b>本文</b>")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("対応コード"), "content_hidden");
  const finish = screen.getByRole("button", { name: "対応記録済みにする" });
  await waitFor(() => expect(finish).toBeEnabled());
  await userEvent.click(finish);
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]).toEqual({
    url: "/api/moderation/reports/orbit/r1/move",
    body: { revision: 3, to: "actioned", resolution: "content_hidden" },
  });
});

it("sends a mail to the reporter once, however often it is tried", async () => {
  const { writes, failing } = setup();
  failing(true);
  const text = await screen.findByLabelText(/メール本文/);
  await userEvent.type(text, "確認しました");
  const send = screen.getByRole("button", { name: "メールを送信" });
  await waitFor(() => expect(send).toBeEnabled());
  await userEvent.click(send);
  expect(await screen.findByRole("alert")).toHaveTextContent("失敗");
  expect(text).toHaveValue("確認しました");
  failing(false);
  await userEvent.click(send);
  await waitFor(() => expect(text).toHaveValue(""));
  expect(writes).toHaveLength(2);
  expect(writes[0]?.body.idempotencyKey).toBe(writes[1]?.body.idempotencyKey);
});

it("offers signed decisions where the app carries them out", async () => {
  setup({ signedDecisions: true, allowedStatuses: [], contactable: false });
  const remove = await screen.findByRole("button", { name: "コンテンツを削除" });
  await waitFor(() => expect(remove).toBeEnabled());
  expect(screen.queryByLabelText("対応コード")).toBeNull();
  expect(screen.getByText(/返信先メールアドレスが登録されていません/)).toBeInTheDocument();
});
