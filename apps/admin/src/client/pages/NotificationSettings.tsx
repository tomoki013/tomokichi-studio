import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DataState } from "../components/primitives";
import { api } from "../lib/api";

/** `GET /api/notifications` from inquiry-platform v0.22.0. */
type Settings = { emailEnabled: boolean };
type Overview = { emailConfigured: boolean; settings: Settings };

/**
 * 設定 → 通知.
 *
 * Only the operator mail is set here. Telegram and Discord are delivered by
 * the notification hub (tomokichi-notification) and set up there.
 */
export function NotificationSettings() {
  const client = useQueryClient();
  const overview = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get<Overview>("/api/notifications"),
  });
  const save = useMutation({
    mutationFn: (settings: Settings) => api.put<Settings>("/api/notifications/settings", settings),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const data = overview.data;

  return (
    <section className="ops-page">
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">SETTINGS / NOTIFICATIONS</p>
          <h1>通知設定</h1>
        </div>
      </header>
      <DataState loading={overview.isLoading} error={overview.error} empty={false} emptyMessage="">
        {data && (
          <div className="space-y-6">
            <section className="ops-panel">
              <h2 className="font-medium mb-3">メール通知</h2>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={data.settings.emailEnabled}
                  disabled={save.isPending}
                  onChange={(event) => save.mutate({ emailEnabled: event.target.checked })}
                />
                <span>
                  <span className="block text-sm text-ink">新着をメールで知らせる</span>
                  <span className="block text-xs text-ink-faint">
                    {data.emailConfigured
                      ? "Ticket番号と対象アプリだけを送ります。内容は管理画面でのみ確認できます。"
                      : "この環境ではメール通知の宛先が設定されていません。"}
                  </span>
                </span>
              </label>
              {save.error ? (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {save.error.message}
                </p>
              ) : null}
            </section>
            <section className="ops-panel">
              <h2 className="font-medium mb-1">Telegram・Discord</h2>
              <p className="text-sm text-ink-soft">
                通知基盤（tomokichi-notification）から届きます。宛先の設定は通知基盤で行います。
              </p>
            </section>
          </div>
        )}
      </DataState>
    </section>
  );
}
