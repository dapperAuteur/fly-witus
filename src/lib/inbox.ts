// WitUS Inbox push client.
//
// Fires events to the cross-product Inbox bus at INBOX_INGEST_URL. The
// Inbox project (witus-inbox repo) verifies the HMAC + dispatches each
// event to its own configured downstream channels — including SMS via
// mobile-text-alerts when priority='high'. fly-witus only labels and
// posts; channel routing is Inbox's responsibility.
//
// Auth: HMAC-SHA256 over `${timestamp}.${rawBody}` using the per-source
// secret. 5-minute replay window enforced server-side. See the
// witus-inbox webhook contract docs + reference impl at
// witus-inbox/examples/sender.ts.
//
// Fail-soft: every error is caught, logged, and swallowed. The callers
// (admin-notify.ts, feedback-notify.ts) treat Inbox as best-effort: a flaky
// Inbox can't block the user's CashApp submission flow or break the cron sweep.
//
// Contract: every event goes through `toInboxContract` (inbox-contract.ts)
// before it is signed, so a blank name or an address the Inbox would refuse
// is left out instead of costing the whole event a 400. A refusal is logged
// with form_type and HTTP status only (never the body, email or name) and is
// not retried: a 4xx is permanent, the same body gets the same answer.

import { createHmac } from "node:crypto";
import { env, hasInbox } from "./env";
import { toInboxContract, type InboxEvent } from "./inbox-contract";

export type { InboxEvent, InboxPriority } from "./inbox-contract";

const REQUEST_TIMEOUT_MS = 5_000;

export interface InboxConfig {
  url: string;
  secret: string;
  sourceSlug: string;
}

export interface InboxPushResult {
  ok: boolean;
  /** HTTP status when the Inbox answered; absent when the request never completed. */
  status?: number;
}

/** Sign and send one event. Never throws. Exported for scripts/verify-inbox-contract.ts. */
export async function sendInboxEvent(
  event: InboxEvent,
  config: InboxConfig,
): Promise<InboxPushResult> {
  const shaped = toInboxContract(event);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const rawBody = JSON.stringify(shaped);
  const signature = createHmac("sha256", config.secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  try {
    const res = await fetch(config.url, {
      method: "POST",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        "X-Witus-Source": config.sourceSlug,
        "X-Witus-Timestamp": timestamp,
        "X-Witus-Signature": `sha256=${signature}`,
      },
      body: rawBody,
    });

    if (!res.ok) {
      console.warn("[inbox] push rejected", {
        form_type: shaped.form_type,
        http_status: res.status,
      });
      return { ok: false, status: res.status };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    console.warn("[inbox] push failed", {
      form_type: shaped.form_type,
      error: err instanceof Error ? err.name : "UnknownError",
    });
    return { ok: false };
  }
}

export async function pushToInbox(event: InboxEvent): Promise<InboxPushResult> {
  if (!hasInbox) {
    // Capability gate — leave the post-merge env-population a deploy-time
    // task instead of a code change. See plans/user-tasks/10-… for the
    // BAM-side wiring.
    return { ok: false };
  }

  return sendInboxEvent(event, {
    url: env.INBOX_INGEST_URL!,
    secret: env.INBOX_INGEST_SECRET!,
    sourceSlug: env.INBOX_SOURCE_SLUG!,
  });
}
