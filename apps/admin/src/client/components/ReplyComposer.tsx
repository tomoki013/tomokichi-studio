import type {
  AppliedTemplate,
  AppMailSettings,
  ReplyTemplate,
  SupportDraft,
  SupportThreadDetail,
} from "@inquiry-platform/core";
import { replySubjectFor } from "@inquiry-platform/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api, query } from "../lib/api";
import { useSession } from "../lib/session";
import { Dialog } from "./Dialog";
import { Button, inputClass } from "./primitives";

type Mode = "reply" | "note";
type DraftState = "idle" | "saving" | "saved" | "failed";

const DRAFT_DEBOUNCE_MS = 800;
const SUBJECT_LIMIT = 200;

interface InquiryReplyPreview {
  from: string;
  to: string[];
  cc: string[];
  subject: string;
  subjectEditable: boolean;
  reply: boolean;
  drafts: boolean;
  templates: boolean;
  signature: boolean;
  mailConfigured: boolean;
}

/**
 * Writing back.
 *
 * Three things this component is careful about, in order of how bad getting
 * them wrong would be:
 *
 * 1. **An internal note is a different tab and a different endpoint.** Not a
 *    checkbox on the send button. The two paths do not share a request, and on
 *    the server they do not share a service — see `SupportService` versus
 *    `ReplyService`.
 * 2. **The draft is never thrown away by this component.** It is autosaved,
 *    restored on mount, and only the server deletes it, only after a provider
 *    has accepted the mail. A failed send leaves the text exactly where it was.
 * 3. **Inserting a template over existing text asks first.** Losing a half
 *    written reply to a mis-click is the small disaster that makes people stop
 *    trusting a composer.
 */
export function ReplyComposer({
  thread,
  mailConfigured,
  ticketId,
  onSent: notifySent,
  sendOptions,
}: {
  ticketId?: string;
  thread: SupportThreadDetail;
  mailConfigured: boolean;
  /** Told after a provider accepted the mail — never for a draft or a note. */
  onSent?: () => void;
  /** Shown beside the send button, e.g. what should happen to the ticket after. */
  sendOptions?: React.ReactNode;
}) {
  const client = useQueryClient();
  const subjectHintId = useId();
  const [mode, setMode] = useState<Mode>(thread.requesterEmail ? "reply" : "note");
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  const [draftState, setDraftState] = useState<DraftState>("idle");
  const [pendingTemplate, setPendingTemplate] = useState<(AppliedTemplate & { id: string }) | null>(
    null,
  );
  const [editedSubject, setEditedSubject] = useState<string | null>(null);
  const [appliedTemplate, setAppliedTemplate] = useState<{ id: string; subject: string } | null>(
    null,
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [sending, setSending] = useState(false);
  const draftWrite = useRef<Promise<unknown> | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  // One key per composed reply, reused across retries so a double-click or a
  // retried fetch produces one mail. Regenerated only after a send succeeds.
  const idempotencyKey = useRef(crypto.randomUUID());
  const loadedDraftFor = useRef<string | null>(null);

  const isReport = Boolean(thread.reportId);
  const hasReplyAddress = Boolean(thread.requesterEmail);
  const basePath = `/api/support/threads/${thread.id}`;
  const preview = useQuery({
    queryKey: ["reply-preview", thread.id, appliedTemplate?.id],
    queryFn: () =>
      api.get<InquiryReplyPreview>(
        `${basePath}/reply-preview${query({ templateId: appliedTemplate?.id })}`,
      ),
    enabled: hasReplyAddress && !isReport,
    placeholderData: (previous) => previous,
  });
  const draftEnabled = hasReplyAddress && (isReport || preview.data?.drafts === true);
  const templatesEnabled = hasReplyAddress && (isReport || preview.data?.templates === true);
  const signatureEnabled = isReport || preview.data?.signature === true;
  const sendConfigured = isReport ? mailConfigured : preview.data?.mailConfigured;
  const replyEnabled = isReport || preview.data?.reply === true;

  const draft = useQuery({
    queryKey: ["support-draft", thread.id],
    queryFn: () => api.get<SupportDraft | null>(`${basePath}/draft`),
    enabled: draftEnabled,
  });

  const settings = useQuery({
    queryKey: ["mail-settings"],
    queryFn: () => api.get<AppMailSettings[]>("/api/support/mail-settings"),
    enabled: hasReplyAddress && signatureEnabled,
  });
  const profile = useSession().data?.profile;
  const signature =
    settings.data?.find((s) => s.appId === thread.appId)?.signatureText?.trim() ||
    settings.data?.find((s) => !s.appId)?.signatureText?.trim() ||
    profile?.defaultSignature.trim() ||
    "";

  const cc = isReport
    ? replyAllPreview(thread, profile?.replyFromAddress)
    : (preview.data?.cc ?? []);
  const defaultSubject = isReport
    ? (appliedTemplate?.subject ?? replySubjectFor(thread))
    : (preview.data?.subject ?? "");
  const subject = editedSubject ?? defaultSubject;
  const subjectInvalid =
    editedSubject !== null &&
    (!subject.trim() || subject.trim().length > SUBJECT_LIMIT || /[\r\n]/.test(subject));
  const closing = profile?.replyClosing?.trim() ?? "";

  const templates = useQuery({
    queryKey: ["reply-templates", thread.appId ?? "default"],
    enabled: templatesEnabled,
    queryFn: () =>
      api.get<ReplyTemplate[]>(
        `/api/support/templates${thread.appId ? `?forAppId=${thread.appId}` : ""}`,
      ),
  });

  // Restore once per thread. Not on every fetch: a background refetch must not
  // overwrite what somebody is in the middle of typing.
  useEffect(() => {
    if (!draftEnabled || draft.data === undefined || loadedDraftFor.current === thread.id) return;
    loadedDraftFor.current = thread.id;
    setBody((current) => current || draft.data?.bodyText || "");
  }, [draftEnabled, draft.data, thread.id]);

  const saveDraft = useMutation({
    mutationFn: (bodyText: string) =>
      api.put<SupportDraft>(`/api/support/threads/${thread.id}/draft`, { bodyText }),
    onMutate: () => setDraftState("saving"),
    onSuccess: () => setDraftState("saved"),
    // The text on screen is never touched by a save failure. Somebody's words
    // are not this component's to discard because a request failed.
    onError: () => setDraftState("failed"),
  });

  const saveRef = useRef(saveDraft);
  saveRef.current = saveDraft;

  /** Debounced, so a paragraph of typing is one write rather than forty. */
  useEffect(() => {
    if (!draftEnabled || loadedDraftFor.current !== thread.id || sending) return;
    if (body === (draft.data?.bodyText ?? "")) return;
    const timer = setTimeout(() => {
      draftWrite.current = saveRef.current.mutateAsync(body).catch(() => undefined);
    }, DRAFT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [body, thread.id, draft.data?.bodyText, draftEnabled, sending]);

  const applyTemplate = useCallback(
    async (templateId: string) => {
      if (!templateId) return;
      const applied = await api.post<AppliedTemplate>(
        `/api/support/threads/${thread.id}/apply-template`,
        { templateId },
      );
      if (body.trim().length === 0) {
        setBody(applied.bodyText);
        setAppliedTemplate({ id: templateId, subject: applied.subject });
        setSelectedTemplateId(templateId);
      } else {
        setPendingTemplate({ ...applied, id: templateId });
      }
    },
    [body, thread.id],
  );

  const onSent = (updated: SupportThreadDetail) => {
    idempotencyKey.current = crypto.randomUUID();
    setBody("");
    setAppliedTemplate(null);
    setEditedSubject(null);
    setSelectedTemplateId("");
    setDraftState("idle");
    loadedDraftFor.current = thread.id;
    client.setQueryData(["support-draft", thread.id], null);
    setSendError(null);
    client.setQueryData(["support-thread", thread.id], updated);
    void client.invalidateQueries({ queryKey: ["support-draft", thread.id] });
    void client.invalidateQueries({ queryKey: ["reply-preview", thread.id] });
    void client.invalidateQueries({ queryKey: ["support-threads"] });
    void client.invalidateQueries({ queryKey: ["dashboard"] });
    void client.invalidateQueries({ queryKey: ["tickets"] });
    notifySent?.();
  };

  const send = useMutation({
    onMutate: () => setSending(true),
    onSettled: () => setSending(false),
    mutationFn: async (reopenIfResolved: boolean) => {
      await draftWrite.current;
      if (draftEnabled) await saveRef.current.mutateAsync(body);
      const path = thread.reportId
        ? `/api/reports/${thread.reportId}/reply`
        : `/api/support/threads/${thread.id}/reply`;
      return api.post<SupportThreadDetail>(path, {
        bodyText: body,
        idempotencyKey: idempotencyKey.current,
        reopenIfResolved,
        templateId: appliedTemplate?.id,
        ...(preview.data?.subjectEditable &&
        editedSubject !== null &&
        editedSubject.trim() !== defaultSubject
          ? { subject: editedSubject.trim() }
          : {}),
      });
    },
    onSuccess: onSent,
    onError: (error) =>
      setSendError(error instanceof Error ? error.message : "送信できませんでした。"),
  });

  const addNote = useMutation({
    mutationFn: () =>
      ticketId
        ? api
            .post(`/api/tickets/${ticketId}/notes`, {
              body: note,
              idempotencyKey: idempotencyKey.current,
            })
            .then(() => thread)
        : api.post<SupportThreadDetail>(`/api/support/threads/${thread.id}/notes`, {
            bodyText: note,
          }),
    onSuccess: (updated) => {
      setNote("");
      idempotencyKey.current = crypto.randomUUID();
      void client.invalidateQueries({ queryKey: ["tickets"] });
      client.setQueryData(["support-thread", thread.id], updated);
    },
  });

  const isSpam = thread.status === "spam";
  // Nothing to reply to. The app forms only ask for an address when somebody
  // wants an answer, so a thread can legitimately arrive with nowhere to send
  // one — the message is still here to be read, and 運営メモ still works.
  const canSend =
    replyEnabled &&
    sendConfigured &&
    hasReplyAddress &&
    !isSpam &&
    !subjectInvalid &&
    !preview.isPlaceholderData &&
    !preview.isError &&
    body.trim().length > 0 &&
    !send.isPending;

  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      {!hasReplyAddress ? (
        <div className="mb-4 rounded-md bg-line-soft/60 p-4">
          <p className="text-sm font-medium text-ink">返信先メールアドレスなし</p>
          <p className="mt-1 text-xs text-ink-soft">
            メールでの返信はできません。内容を確認し、運営メモに対応を記録できます。
          </p>
        </div>
      ) : null}
      <div role="tablist" aria-label="返信モード" className="mb-4 flex gap-1">
        {hasReplyAddress ? (
          <ModeTab active={mode === "reply"} onClick={() => setMode("reply")}>
            返信
          </ModeTab>
        ) : null}
        <ModeTab active={mode === "note"} onClick={() => setMode("note")}>
          運営メモ
        </ModeTab>
      </div>

      {mode === "reply" && hasReplyAddress ? (
        <>
          <dl className="mb-4 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
            <Meta label="宛先">{preview.data?.to.join(", ") ?? thread.requesterEmail}</Meta>
            {cc.length > 0 && <Meta label="CC">{cc.join(", ")}</Meta>}
            <Meta label="差出人">{preview.data?.from ?? profile?.replyFromAddress ?? ""}</Meta>
          </dl>
          {preview.data?.subjectEditable ? (
            <div className="mb-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-ink-soft">件名</span>
                <input
                  className={inputClass}
                  value={subject}
                  maxLength={SUBJECT_LIMIT}
                  aria-invalid={subjectInvalid}
                  aria-describedby={subjectHintId}
                  onChange={(event) => setEditedSubject(event.target.value)}
                />
              </label>
              <p
                id={subjectHintId}
                className={`mt-1 text-xs ${subjectInvalid ? "text-danger" : "text-ink-faint"}`}
              >
                {subjectInvalid
                  ? "件名を1〜200文字で入力してください。"
                  : "チケット番号は送信時に自動で付きます。"}
              </p>
            </div>
          ) : defaultSubject ? (
            <dl className="mb-3 text-xs">
              <Meta label="件名">{defaultSubject}</Meta>
            </dl>
          ) : null}

          {templatesEnabled && (
            <div className="mb-3">
              <label className="block max-w-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">定型文を選択</span>
                <select
                  className={inputClass}
                  value={pendingTemplate?.id ?? selectedTemplateId}
                  onChange={(event) => {
                    setSendError(null);
                    void applyTemplate(event.target.value).catch((error: unknown) =>
                      setSendError(
                        error instanceof Error ? error.message : "定型文を読み込めませんでした。",
                      ),
                    );
                  }}
                >
                  <option value="">選択してください</option>
                  {(templates.data ?? [])
                    .filter((template) => !template.key.startsWith("inquiry_receipt"))
                    .map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.appSlug ? `[${template.appSlug}] ` : ""}
                        {template.name}
                      </option>
                    ))}
                </select>
              </label>
              {(templates.data ?? []).length === 0 ? (
                <p className="mt-1 text-xs text-ink-faint">登録された定型文がありません。</p>
              ) : null}
            </div>
          )}

          <label className="block">
            <span className="sr-only">返信本文</span>
            <textarea
              className={`${inputClass} min-h-56 leading-relaxed`}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="返信を書く"
            />
          </label>

          {signatureEnabled && (
            <div className="mt-4 border-l-2 border-accent pl-4">
              <p className="mb-2 text-xs text-ink-faint">
                送信時に自動挿入される{closing ? "結びと" : ""}署名
              </p>
              {closing && !body.trimEnd().endsWith(closing) ? (
                <p className="mb-3 text-xs whitespace-pre-wrap text-ink-soft">{closing}</p>
              ) : null}
              <p className="text-xs whitespace-pre-wrap text-ink-soft">{signature}</p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-xs text-ink-faint">
              {draftState === "saving"
                ? "保存中…"
                : draftState === "saved"
                  ? "下書き保存済み"
                  : draftState === "failed"
                    ? "下書きを保存できませんでした"
                    : ""}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {sendOptions}
              <Button
                variant="primary"
                disabled={!canSend}
                title={
                  sendConfigured === false
                    ? "メール送信機能が設定されていません"
                    : !hasReplyAddress
                      ? "返信先のアドレスがありません"
                      : isSpam
                        ? "迷惑メールに分類されています。先に解除してください。"
                        : undefined
                }
                onClick={() => {
                  setSendError(null);
                  // A resolved thread is reopened only after somebody says so.
                  if (thread.status === "resolved") setConfirmReopen(true);
                  else send.mutate(false);
                }}
              >
                {send.isPending ? "送信中…" : "送信"}
              </Button>
            </div>
          </div>

          {!isReport && preview.isError ? (
            <p role="alert" className="mt-2 text-xs text-danger">
              返信情報を読み込めませんでした。
            </p>
          ) : null}
          {preview.data?.reply === false ? (
            <p className="mt-2 text-xs text-warn">この受付先ではメール返信が無効です。</p>
          ) : null}
          {sendConfigured === false ? (
            <p className="mt-2 text-xs text-warn">メール送信機能が設定されていません。</p>
          ) : null}
          {!hasReplyAddress ? (
            <p className="mt-2 text-xs text-warn">
              返信を希望せずに送られた問い合わせです。返信先のアドレスがないため送信できません。
            </p>
          ) : null}
          {isSpam ? (
            <p className="mt-2 text-xs text-warn">
              迷惑メールに分類された問い合わせには返信できません。
            </p>
          ) : null}
          {sendError ? (
            <p role="alert" className="mt-2 text-xs text-danger">
              {sendError}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <p className="mb-2 text-xs text-ink-faint">
            運営メモは運営内のメモです。相手にメール送信されません。
          </p>
          <label className="block">
            <span className="sr-only">運営メモ</span>
            <textarea
              className={`${inputClass} min-h-40`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="mt-3 flex justify-end">
            <Button
              disabled={note.trim().length === 0 || addNote.isPending}
              onClick={() => addNote.mutate()}
            >
              {addNote.isPending ? "保存中…" : "メモを追加"}
            </Button>
          </div>
        </>
      )}

      <Dialog
        open={pendingTemplate !== null}
        title="現在の下書きを置き換えますか？"
        onClose={() => setPendingTemplate(null)}
        footer={
          <>
            <Button variant="quiet" onClick={() => setPendingTemplate(null)}>
              キャンセル
            </Button>
            <Button
              onClick={() => {
                // Appending mixes two templates' words together; whichever
                // subject is already in force stays in force.
                setBody((current) => `${current}\n\n${pendingTemplate?.bodyText ?? ""}`);
                setSelectedTemplateId(pendingTemplate?.id ?? "");
                setPendingTemplate(null);
              }}
            >
              末尾に追加
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setBody(pendingTemplate?.bodyText ?? "");
                if (pendingTemplate) {
                  setSelectedTemplateId(pendingTemplate.id);
                  setAppliedTemplate({ id: pendingTemplate.id, subject: pendingTemplate.subject });
                }
                setPendingTemplate(null);
              }}
            >
              置き換える
            </Button>
          </>
        }
      >
        すでに書きかけの本文があります。
      </Dialog>

      <Dialog
        open={confirmReopen}
        title="この問い合わせは解決済みです"
        onClose={() => setConfirmReopen(false)}
        footer={
          <>
            <Button variant="quiet" onClick={() => setConfirmReopen(false)}>
              キャンセル
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmReopen(false);
                send.mutate(true);
              }}
            >
              再開して返信
            </Button>
          </>
        }
      >
        送信するとステータスを「未対応」に戻します。
      </Dialog>
    </section>
  );
}

function ModeTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
        active ? "bg-accent-soft text-accent" : "text-ink-soft hover:bg-line-soft hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-ink-faint">{label}</dt>
      <dd className="truncate text-ink">{children}</dd>
    </div>
  );
}

export function replyAllPreview(thread: SupportThreadDetail, from: string | undefined): string[] {
  const latest = [...thread.messages].reverse().find((m) => m.direction === "inbound");
  if (!latest) return [];
  const own = (from ?? "").trim().toLowerCase();
  const ownDomain = own.split("@")[1];
  const person = thread.requesterEmail?.trim().toLowerCase();
  const found = [latest.sender ?? "", ...(latest.recipient ?? "").split(",")]
    .map((a) => a.trim().toLowerCase())
    .filter(
      (a) =>
        /^[^\s@<>,]+@[^\s@<>,]+$/.test(a) &&
        a !== person &&
        a !== own &&
        (!ownDomain || a.split("@")[1] !== ownDomain),
    );
  return [...new Set(found)].slice(0, 10);
}
