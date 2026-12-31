import { operatorOf, refuse } from "./moderation";

/**
 * The ticket platform's own console, shown here for Studio's apps: `/ticket-desk/`.
 *
 * Which projects it covers is fixed in the binding's `props`
 * (`cloudflare.config.ts`). Who is asking, and whether they may change
 * anything, is what the gateway says, as for the rest of this console.
 */
export const DESK_PATH = "/ticket-desk";

/** The part of ticket-platform's `ProjectConsole` used here. */
export interface TicketDesk {
  serve(
    request: Request,
    visit: { base: string; operator: { id: string }; readOnly: boolean; home: string },
  ): Promise<Response>;
}

export const isDeskPath = (pathname: string) =>
  pathname === DESK_PATH || pathname.startsWith(`${DESK_PATH}/`);

export async function handleDesk(
  request: Request,
  env: { GATEWAY: { fetch(request: Request): Promise<Response> }; TICKET_DESK?: unknown },
): Promise<Response> {
  // The Access cookie comes along from any site; the Origin does not lie.
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("Origin") !== new URL(request.url).origin
  )
    return refuse("FORBIDDEN", "この操作は許可されていません。");
  const operator = await operatorOf(request, env);
  if (operator instanceof Response) return operator;
  if (!operator.may("tickets:read")) return refuse("FORBIDDEN", "この操作の権限がありません。");
  const desk = env.TICKET_DESK as TicketDesk | undefined;
  if (!desk) return refuse("INTERNAL_ERROR", "チケット基盤に接続できません。");
  try {
    return await desk.serve(request, {
      base: DESK_PATH,
      operator: { id: operator.id },
      readOnly: !operator.may("tickets:operate"),
      home: "/",
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "ticket_desk.failed",
        error: error instanceof Error ? error.name : "unknown",
      }),
    );
    return refuse("INTERNAL_ERROR", "チケット基盤に接続できませんでした。");
  }
}
