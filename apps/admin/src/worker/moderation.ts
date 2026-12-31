/**
 * The console's way to the moderation platform: `/api/moderation/*`.
 *
 * Reports are decided there, not in inquiry-platform, so these requests do not
 * go to the gateway. Who is asking still does: the gateway checks Access's JWT
 * and says what the role may do, and only its answer opens anything here.
 */
type Failure = { ok: false; error: { code: string; message: string } };
type Result<T> = { ok: true; value: T } | Failure;

/** What this console uses of the platform's Service Binding. */
export interface ModerationDesk {
  list(input: object): Promise<Result<{ items: { id: string; project: string }[]; total: number }>>;
  get(input: object): Promise<Result<unknown>>;
  conversation(input: object): Promise<Result<unknown>>;
  move(input: object): Promise<Result<unknown>>;
  note(input: object): Promise<Result<unknown>>;
  message(input: object): Promise<Result<unknown>>;
  prepareDecision(input: object): Promise<Result<unknown>>;
  completeDecision(input: object): Promise<Result<unknown>>;
  decideAppeal(input: object): Promise<Result<unknown>>;
  fetch(request: Request): Promise<Response>;
}

interface Env {
  GATEWAY: { fetch(request: Request): Promise<Response> };
  MODERATION?: unknown;
}

const PREFIX = "/api/moderation/reports/";
const STATUS: Record<string, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_STATUS_TRANSITION: 409,
};

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
export const refuse = (code: string, message: string) =>
  json({ ok: false, error: { code, message } }, STATUS[code] ?? 500);
const answer = (result: Result<unknown>) =>
  result.ok
    ? json({ ok: true, data: result.value })
    : refuse(result.error.code, result.error.message);

export const isModerationPath = (pathname: string) => pathname.startsWith(PREFIX);

/**
 * The signed-in operator, as the gateway answers for this very request. Its
 * answer means that it verified the token, so the subject can be read from it.
 */
export async function operatorOf(
  request: Request,
  env: Pick<Env, "GATEWAY">,
): Promise<{ id: string; may(permission: string): boolean } | Response> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return refuse("UNAUTHORIZED", "ログインしてください。");
  const session = await env.GATEWAY.fetch(
    new Request(new URL("/api/session", request.url), {
      headers: { "Cf-Access-Jwt-Assertion": token },
    }),
  );
  if (!session.ok) return session;
  const { data } = (await session.json()) as { data?: { permissions?: string[] } };
  let id: unknown;
  try {
    const payload = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    id = (JSON.parse(atob(payload)) as { sub?: unknown }).sub;
  } catch {}
  if (typeof id !== "string" || !id) return refuse("UNAUTHORIZED", "ログインしてください。");
  const granted = new Set(data?.permissions);
  return { id, may: (permission) => granted.has(permission) };
}

export async function handleModeration(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.slice(PREFIX.length).split("/");
  const write = request.method === "POST";
  if (!write && request.method !== "GET") return refuse("NOT_FOUND", "見つかりません。");
  // The Access cookie comes along from any site; the Origin does not lie.
  if (write && request.headers.get("Origin") !== url.origin)
    return refuse("FORBIDDEN", "この操作は許可されていません。");

  const operator = await operatorOf(request, env);
  if (operator instanceof Response) return operator;
  const desk = env.MODERATION as ModerationDesk | undefined;
  const need = (permission: string) =>
    operator.may(permission) ? null : refuse("FORBIDDEN", "この操作の権限がありません。");
  const denied = need("moderation:read");
  if (denied) return denied;
  if (!desk) return refuse("INTERNAL_ERROR", "通報基盤に接続できません。");

  try {
    // By its id, the app's own id, or the ticket's number.
    if (!write && path.length === 1) {
      const found = await desk.list({ text: decodeURIComponent(path[0] ?? ""), limit: 1 });
      if (!found.ok) return answer(found);
      const [report] = found.value.items;
      if (!report || !path[0]) return refuse("NOT_FOUND", "通報が見つかりません。");
      return answer(await desk.get({ project: report.project, reportId: report.id }));
    }
    const [project = "", reportId = "", action = "", step = ""] = path;
    const about = { project, reportId };
    if (!write) {
      if (action === "conversation" && path.length === 3)
        return answer(await desk.conversation(about));
      if (action === "evidence" && path.length === 4) return await evidence(desk, path);
      return refuse("NOT_FOUND", "見つかりません。");
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return refuse("VALIDATION_ERROR", "入力が不正です。");
    // Last, so that nothing in the body can name another report or operator.
    const input = { ...body, ...about, operator: { id: operator.id } };
    const run = async (permission: string, call: () => Promise<Result<unknown>>) =>
      need(permission) ?? answer(await call());
    switch (path.length > 4 ? "" : [action, step].filter(Boolean).join("/")) {
      case "move":
        return await run(body.to === "reviewing" ? "moderation:review" : "moderation:decide", () =>
          desk.move(input),
        );
      case "notes":
        return await run("moderation:review", () => desk.note(input));
      case "messages":
        return await run("moderation:reply", () => desk.message(input));
      case "appeals":
        return await run("moderation:decide", () => desk.decideAppeal(input));
      case "decision/prepare":
        return await run("moderation:decide", () => desk.prepareDecision(input));
      case "decision/complete":
        return await run("moderation:decide", () => desk.completeDecision(input));
      default:
        return refuse("NOT_FOUND", "見つかりません。");
    }
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "moderation.failed",
        error: error instanceof Error ? error.name : "unknown",
      }),
    );
    return refuse("INTERNAL_ERROR", "通報基盤に接続できませんでした。");
  }
}

/** Only pictures are shown, and never as a document of this origin. */
async function evidence(desk: ModerationDesk, path: string[]): Promise<Response> {
  const [project = "", reportId = "", , evidenceId = ""] = path;
  const found = await desk.fetch(
    new Request(
      `https://moderation/projects/${encodeURIComponent(project)}/reports/${encodeURIComponent(reportId)}/evidence/${encodeURIComponent(evidenceId)}`,
    ),
  );
  if (!found.ok)
    return refuse(found.status === 404 ? "NOT_FOUND" : "INTERNAL_ERROR", "証拠を取得できません。");
  const type = found.headers.get("Content-Type") ?? "";
  const picture = /^image\/(jpeg|png|webp|gif|heic|heif|avif)$/.test(type);
  return new Response(found.body, {
    headers: {
      "Content-Type": picture ? type : "application/octet-stream",
      "Content-Disposition": picture ? "inline" : "attachment",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
