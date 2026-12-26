import type { ReportStatus } from "@inquiry-platform/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import {
  Button,
  DataState,
  inputClass,
  Page,
  StatusPill,
  Timestamp,
} from "../components/primitives";
import { ApiError, api } from "../lib/api";
import { reportStatusLabels } from "../lib/labels";
import { useSession } from "../lib/session";
import { ContentActions } from "./ReportDetail";
import { LegacyTicketRedirect } from "./Tickets";

/** A report as the moderation platform answers it, as far as this screen shows it. */
export interface ModeratedReport {
  id: string;
  project: string;
  externalId: string;
  ticketNumber: string | null;
  targetType: string;
  targetId: string | null;
  contextId: string | null;
  reason: string;
  priority: string;
  status: ReportStatus;
  revision: number;
  detail: string | null;
  snapshot: string | null;
  contactable: boolean;
  resolution: string | null;
  resolutionNote: string | null;
  signedDecisions: boolean;
  allowedStatuses: ReportStatus[];
  reportedAt: string;
  updatedAt: string;
  events: Array<{
    id: string;
    type: string;
    from: ReportStatus | null;
    to: ReportStatus | null;
    note: string | null;
    createdAt: string;
  }>;
  evidence: Array<{
    id: string;
    contentType: string;
    byteSize: number;
    expiredAt: string | null;
  }>;
  appeals: Array<{
    id: string;
    party: "reporter" | "author";
    reason: string;
    outcome: "upheld" | "overturned" | null;
    note: string | null;
    createdAt: string;
  }>;
  author: { reports: number; reporters: number; actioned: number } | null;
}
interface Message {
  id: string;
  direction: "inbound" | "outbound";
  body: string;
  automatic: boolean;
  createdAt: string;
}

const eventLabels: Record<string, string> = {
  created: "受付",
  status_changed: "状態を変更",
  reopened: "再審査を開始",
  note_added: "メモ",
  reporter_messaged: "通報者へ送信",
  reporter_replied: "通報者から返信",
  evidence_expected: "証拠の転送待ち",
  evidence_added: "証拠を受信",
  decision_applied: "コンテンツへの対応を反映",
  resolution_set: "対応を記録",
  appealed: "異議申し立て",
  appeal_upheld: "異議を退けた",
  appeal_overturned: "異議を認めた",
};

/** The review of one report, found by its id or by the number of its ticket. */
export function ModerationReport({
  reference,
  onChanged,
}: {
  reference: string;
  onChanged?: () => void;
}) {
  const client = useQueryClient();
  const session = useSession().data;
  const may = (permission: string) => session?.permissions?.includes(permission) ?? false;
  const key = ["moderation-report", reference];
  const report = useQuery({
    queryKey: key,
    queryFn: () =>
      api.get<ModeratedReport>(`/api/moderation/reports/${encodeURIComponent(reference)}`),
  });
  const r = report.data;
  const changed = (next: ModeratedReport) => {
    client.setQueryData(key, next);
    onChanged?.();
  };
  const path = r ? `/api/moderation/reports/${r.project}/${r.id}` : "";
  return (
    <DataState loading={report.isLoading} error={report.error} empty={false} emptyMessage="">
      {r && (
        <div className="space-y-5 mb-5">
          <section className="ops-panel">
            <h2 className="font-medium mb-3">
              通報対象 <StatusPill status={r.status} />
            </h2>
            <p className="text-xs text-ink-soft">
              {r.targetType} · {r.reason} · 受付ID {r.externalId}
            </p>
            {r.targetId && (
              <p className="font-mono text-xs break-all mt-1">
                {[r.contextId, r.targetId].filter(Boolean).join(" / ")}
              </p>
            )}
            {/* Written by users: always text, never markup. */}
            <p className="whitespace-pre-wrap text-sm mt-3">{r.snapshot ?? "本文なし"}</p>
            {r.detail && (
              <p className="whitespace-pre-wrap text-sm mt-3">通報者の補足: {r.detail}</p>
            )}
            {r.author && (
              <p className="text-xs text-ink-soft mt-3">
                同じ投稿者への通報 {r.author.reports}件 · 通報者 {r.author.reporters} ID · 対応あり{" "}
                {r.author.actioned}件（違反が確定した件数ではありません）
              </p>
            )}
            <ul className="flex flex-wrap gap-3 mt-4">
              {r.evidence.map((item) => (
                <li key={item.id}>
                  {item.expiredAt ? (
                    <p className="text-xs text-ink-faint">証拠の保存期限が切れました。</p>
                  ) : (
                    <a href={`${path}/evidence/${item.id}`} target="_blank" rel="noreferrer">
                      <img
                        className="max-w-40 rounded border border-line"
                        src={`${path}/evidence/${item.id}`}
                        alt="通報の証拠"
                        loading="lazy"
                      />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
          {r.signedDecisions && (
            <ContentActions<ModeratedReport>
              key={r.id}
              path={path}
              status={r.status}
              onChanged={changed}
              canDecide={may("moderation:decide")}
            />
          )}
          <Review
            key={`${r.id}:${r.revision}`}
            report={r}
            path={path}
            may={may}
            onChanged={changed}
          />
          {r.appeals.map((appeal) => (
            <Appeal
              key={appeal.id}
              appeal={appeal}
              report={r}
              path={path}
              disabled={!may("moderation:decide")}
              onChanged={changed}
            />
          ))}
          <Reporter
            report={r}
            path={path}
            disabled={!may("moderation:reply")}
            onChanged={changed}
          />
          <section className="ops-panel">
            <h2 className="font-medium mb-3">審査の経過</h2>
            <ol className="space-y-3">
              {r.events.map((event) => (
                <li key={event.id} className="border-l-2 border-line pl-3 text-sm">
                  <p>
                    {eventLabels[event.type] ?? event.type}
                    {event.from && event.to && event.from !== event.to && (
                      <span className="ml-2 text-ink-soft">
                        {reportStatusLabels[event.from]} → {reportStatusLabels[event.to]}
                      </span>
                    )}
                  </p>
                  {event.note && (
                    <p className="mt-1 whitespace-pre-wrap text-ink-soft">{event.note}</p>
                  )}
                  <p className="text-xs text-ink-faint">
                    <Timestamp value={event.createdAt} />
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </DataState>
  );
}

interface PartProps {
  report: ModeratedReport;
  path: string;
  onChanged: (report: ModeratedReport) => void;
}
const Problem = ({ error }: { error: Error | null }) =>
  error && (
    <p role="alert" className="mt-2 text-xs text-danger">
      {error.message}
    </p>
  );

function Review({
  report,
  path,
  may,
  onChanged,
}: PartProps & { may: (permission: string) => boolean }) {
  const [resolution, setResolution] = useState("");
  const [note, setNote] = useState("");
  // The same press twice, or a retry, is one note.
  const once = useRef(crypto.randomUUID());
  const move = useMutation({
    mutationFn: (to: ReportStatus) => {
      const finishes = to === "actioned" || to === "closed";
      return api.post<ModeratedReport>(`${path}/move`, {
        revision: report.revision,
        to,
        ...(finishes && resolution.trim() ? { resolution: resolution.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
    },
    onSuccess: onChanged,
  });
  const add = useMutation({
    mutationFn: () =>
      api.post<ModeratedReport>(`${path}/notes`, {
        body: note.trim(),
        idempotencyKey: once.current,
      }),
    onSuccess: (next) => {
      once.current = crypto.randomUUID();
      setNote("");
      onChanged(next);
    },
  });
  const finishable = report.allowedStatuses.some((s) => s === "actioned" || s === "closed");
  return (
    <section className="ops-panel">
      <h2 className="font-medium mb-3">審査</h2>
      {report.resolution && (
        <p className="text-sm mb-3">
          対応: {report.resolution}
          {report.resolutionNote && ` — ${report.resolutionNote}`}
        </p>
      )}
      <label className="block mb-3">
        <span className="mb-1 block text-xs font-medium text-ink-soft">審査メモ</span>
        <textarea
          className={`${inputClass} min-h-20`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {finishable && !report.signedDecisions && (
        <label className="block mb-3">
          <span className="mb-1 block text-xs font-medium text-ink-soft">対応コード</span>
          <input
            className={inputClass}
            value={resolution}
            placeholder="content_hidden など"
            onChange={(e) => setResolution(e.target.value)}
          />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        {report.allowedStatuses.map((to) => (
          <Button
            key={to}
            variant={to === "closed" ? "default" : "primary"}
            disabled={
              move.isPending || !may(to === "reviewing" ? "moderation:review" : "moderation:decide")
            }
            onClick={() => move.mutate(to)}
          >
            {reportStatusLabels[to]}にする
          </Button>
        ))}
        <Button
          disabled={add.isPending || !note.trim() || !may("moderation:review")}
          onClick={() => add.mutate()}
        >
          メモだけ残す
        </Button>
      </div>
      <Problem error={move.error ?? add.error} />
    </section>
  );
}

function Appeal({
  appeal,
  report,
  path,
  disabled,
  onChanged,
}: PartProps & { appeal: ModeratedReport["appeals"][number]; disabled: boolean }) {
  const [note, setNote] = useState("");
  const decide = useMutation({
    mutationFn: (outcome: "upheld" | "overturned") =>
      api.post<ModeratedReport>(`${path}/appeals`, {
        revision: report.revision,
        appealId: appeal.id,
        outcome,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: onChanged,
  });
  return (
    <section className="ops-panel">
      <h2 className="font-medium mb-3">
        異議申し立て（{appeal.party === "reporter" ? "通報者" : "投稿者"}）
      </h2>
      <p className="whitespace-pre-wrap text-sm">{appeal.reason}</p>
      {appeal.outcome ? (
        <p className="mt-3 text-sm text-ink-soft">
          {appeal.outcome === "upheld" ? "判定を維持しました。" : "再審査にしました。"}
          {appeal.note}
        </p>
      ) : (
        <>
          <label className="block my-3">
            <span className="mb-1 block text-xs font-medium text-ink-soft">理由</span>
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={disabled || decide.isPending} onClick={() => decide.mutate("upheld")}>
              判定を維持する
            </Button>
            <Button
              variant="primary"
              disabled={disabled || decide.isPending}
              onClick={() => decide.mutate("overturned")}
            >
              再審査する
            </Button>
          </div>
          <Problem error={decide.error} />
        </>
      )}
    </section>
  );
}

function Reporter({ report, path, disabled, onChanged }: PartProps & { disabled: boolean }) {
  const [body, setBody] = useState("");
  const once = useRef(crypto.randomUUID());
  const mail = useQuery({
    queryKey: ["moderation-conversation", report.id, report.updatedAt],
    queryFn: () => api.get<Message[]>(`${path}/conversation`),
    enabled: report.contactable,
    placeholderData: (previous) => previous,
  });
  const send = useMutation({
    mutationFn: () =>
      api.post<ModeratedReport>(`${path}/messages`, {
        body: body.trim(),
        idempotencyKey: once.current,
      }),
    onSuccess: (next) => {
      once.current = crypto.randomUUID();
      setBody("");
      onChanged(next);
      void mail.refetch();
    },
  });
  return (
    <section className="ops-panel">
      <h2 className="font-medium mb-3">通報者への連絡</h2>
      {!report.contactable ? (
        <p className="text-sm text-ink-soft">
          この通報には返信先メールアドレスが登録されていません。
        </p>
      ) : (
        <>
          <Problem error={mail.error} />
          <ol className="mb-4 space-y-3">
            {mail.data?.map((message) => (
              <li key={message.id} className="rounded-md bg-line-soft/50 p-3">
                <p className="mb-1 text-xs text-ink-soft">
                  {message.direction === "inbound"
                    ? "通報者からの返信"
                    : message.automatic
                      ? "自動受付メール"
                      : "運営から送信"}{" "}
                  · <Timestamp value={message.createdAt} />
                </p>
                <p className="text-sm whitespace-pre-wrap">{message.body}</p>
              </li>
            ))}
          </ol>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">
              メール本文（署名は送信時に付きます）
            </span>
            <textarea
              className={`${inputClass} min-h-32`}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <div className="mt-2">
            <Button
              variant="primary"
              disabled={disabled || send.isPending || !body.trim()}
              onClick={() => send.mutate()}
            >
              メールを送信
            </Button>
          </div>
          {send.isSuccess && (
            <p role="status" className="mt-2 text-xs text-ink-soft">
              受け付けました。送信は数分以内に行われ、失敗したときは自動で再試行します。
            </p>
          )}
          <Problem error={send.error} />
        </>
      )}
    </section>
  );
}

/** Notices link here. A report from before the moderation platform has only a ticket. */
export function ReportPage() {
  const { id = "" } = useParams();
  const report = useQuery({
    queryKey: ["moderation-report", id],
    queryFn: () => api.get<ModeratedReport>(`/api/moderation/reports/${encodeURIComponent(id)}`),
  });
  if (report.error instanceof ApiError && report.error.code === "NOT_FOUND")
    return <LegacyTicketRedirect kind="report" />;
  return (
    <Page
      title="通報"
      actions={
        report.data?.ticketNumber ? (
          <Link className="text-accent text-sm" to={`/tickets/${report.data.ticketNumber}`}>
            チケット {report.data.ticketNumber} →
          </Link>
        ) : null
      }
    >
      <ModerationReport reference={id} />
    </Page>
  );
}
