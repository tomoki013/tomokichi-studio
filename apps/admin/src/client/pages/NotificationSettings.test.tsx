import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NotificationSettings } from "./NotificationSettings";

let sent: Array<{ path: string; body: unknown }>;
let overview: { emailConfigured: boolean; settings: { emailEnabled: boolean } };

beforeEach(() => {
  sent = [];
  overview = { emailConfigured: true, settings: { emailEnabled: true } };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "https://admin.example.invalid");
    if (init?.method && init.method !== "GET") {
      sent.push({ path: url.pathname, body: init.body ? JSON.parse(String(init.body)) : null });
      return new Response(JSON.stringify({ ok: true, data: { emailEnabled: false } }));
    }
    return new Response(JSON.stringify({ ok: true, data: overview }));
  });
});
afterEach(() => vi.unstubAllGlobals());

function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
    >
      <MemoryRouter initialEntries={["/settings/notifications"]}>
        <NotificationSettings />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("saves the mail setting", async () => {
  mount();
  await userEvent.setup().click(await screen.findByRole("checkbox", { name: /メールで知らせる/ }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({ path: "/api/notifications/settings", body: { emailEnabled: false } });
});

it("says when the environment has no mail recipient", async () => {
  overview = { emailConfigured: false, settings: { emailEnabled: true } };
  mount();
  expect(await screen.findByText(/宛先が設定されていません/)).toBeInTheDocument();
});
