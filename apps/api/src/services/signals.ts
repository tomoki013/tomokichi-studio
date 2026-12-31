/**
 * How an operation ended, for the status platform (tomokichi-status,
 * docs/adr/0002). Fixed names and numbers only: no id, address, app or text.
 * Without the binding nothing is written.
 */
export interface SignalBindings {
  SIGNALS?: Pick<AnalyticsEngineDataset, "writeDataPoint">;
}
const SERVICE = "tomokichi-api";

function write(env: SignalBindings | undefined, blobs: string[], doubles: number[]): void {
  try {
    env?.SIGNALS?.writeDataPoint({ indexes: [SERVICE], blobs, doubles });
  } catch {
    // Measuring must never change what is measured.
  }
}

/** `ours` is for a refusal that was not the sender's doing. */
export function recordIntake(
  env: SignalBindings | undefined,
  operation: "contact" | "report",
  status: number,
  startedAt: number,
  ours = false,
): void {
  const outcome = status >= 500 || ours ? "failed" : status >= 400 ? "rejected" : "ok";
  write(env, [operation, outcome, ""], [Date.now() - startedAt]);
}

/** What waits, and since when. The outbox never gives up, so nothing has failed for good. */
export function recordOutbox(
  env: SignalBindings,
  waiting: number,
  since: number | null,
  now = Date.now(),
): void {
  const oldest = since === null ? 0 : Math.max(0, now - since) / 1_000;
  write(env, ["report_outbox", "gauge", ""], [oldest, waiting, 0]);
}
