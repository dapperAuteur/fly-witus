// Verification harness: every WitUS Inbox event Fly sends fits the Inbox's ingest contract.
//
// Run: npm run verify:inbox
//
// The Inbox (witus-inbox app/api/ingest/route.ts) refuses a WHOLE submission with a 400 when one
// top-level field breaks its schema. The 2026-12-09 sender check (witus plans/46) found three gaps
// here, and each one is pinned below so it cannot come back:
//
//   1. The help bubble's reply email was capped at 320, so a 256 to 320 character address passed
//      Fly and was refused by the Inbox. The rule is now the Inbox's own (email, 255 cap).
//   2. The InboxPriority type allowed "low" and "urgent", and payload was optional; the Inbox
//      accepts only normal or high and requires a payload. toInboxContract shapes every body:
//      blank name or refusable email left out, lengths capped.
//   3. A refusal logged the Inbox's response body. It now logs form_type and HTTP status only.
//
// Also pinned: the visitor's user agent is not forwarded to the Inbox in the payload.
//
// No network: fetch is replaced with a stub that records the body and answers with a set status.

import { z } from "zod";
import { contactEmailSchema, feedbackInputSchema } from "../src/lib/feedback-api";
import { feedbackInboxEvent } from "../src/lib/feedback-notify";
import { sendInboxEvent } from "../src/lib/inbox";
import { toInboxContract, type InboxEvent } from "../src/lib/inbox-contract";

let failures = 0;
let checks = 0;

function ok(label: string, condition: boolean, detail = ""): void {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.error(`  FAIL  ${label}${detail ? ` (${detail})` : ""}`);
  }
}

// The Inbox's schema, copied from witus-inbox app/api/ingest/route.ts (origin/main 2026-12-09).
const InboxIngest = z.object({
  form_type: z.string().min(1).max(120),
  submitter_email: z.string().email().max(255).optional(),
  submitter_name: z.string().min(1).max(255).optional(),
  priority: z.enum(["normal", "high"]).default("normal"),
  payload: z.record(z.string(), z.unknown()),
});

// The reply-email rule before 2026-12-09 (src/lib/feedback-api.ts).
const oldContactEmail = z.string().trim().email().max(320).optional().or(z.literal(""));

const LONG_EMAIL = `${"a".repeat(260)}@example.com`; // 272 characters
const USER_AGENT = "Mozilla/5.0 (VerifyAgent)";

function event(overrides: Partial<InboxEvent> = {}): InboxEvent {
  return {
    form_type: "fly_witus_bug",
    submitter_email: "pilot@example.com",
    submitter_name: "Pat Pilot",
    priority: "high",
    payload: { message: "hello" },
    ...overrides,
  };
}

async function main() {
  // 1. The reply email uses the Inbox's rule.
  ok("old rule accepted a 272-character address", oldContactEmail.safeParse(LONG_EMAIL).success);
  ok(
    "the Inbox refuses that address",
    !InboxIngest.safeParse(event({ submitter_email: LONG_EMAIL })).success,
  );
  ok("the new rule refuses it too", !contactEmailSchema.safeParse(LONG_EMAIL).success);
  ok("a blank reply email is still allowed", contactEmailSchema.safeParse("").success);
  ok("a normal reply email is allowed", contactEmailSchema.safeParse("pilot@example.com").success);
  const routeParse = feedbackInputSchema.safeParse({
    type: "bug",
    message: "it broke",
    contactEmail: LONG_EMAIL,
  });
  ok(
    "the route refuses it with a message that names the email",
    !routeParse.success && /email/i.test(routeParse.error.issues[0]?.message ?? ""),
  );

  // 2. toInboxContract shapes every body.
  for (const blank of ["", "   ", "\t"]) {
    const shaped = toInboxContract(event({ submitter_name: blank }));
    ok(`blank name ${JSON.stringify(blank)} is left out`, !("submitter_name" in shaped));
    ok(`blank name ${JSON.stringify(blank)} body passes the Inbox`, InboxIngest.safeParse(shaped).success);
  }
  const longName = toInboxContract(event({ submitter_name: `  ${"n".repeat(300)}  ` }));
  ok("a long name is trimmed and capped at 255", longName.submitter_name?.length === 255);
  for (const bad of [LONG_EMAIL, "pilot@example.c", "first&last@example.com"]) {
    const shaped = toInboxContract(event({ submitter_email: bad }));
    ok(`refusable email ${bad.slice(0, 24)} is left out`, !("submitter_email" in shaped));
    ok(`refusable email ${bad.slice(0, 24)} body passes the Inbox`, InboxIngest.safeParse(shaped).success);
  }
  // @ts-expect-error "low" is not an Inbox priority (the old type allowed it; the Inbox refuses it).
  const lowPriority: InboxEvent = event({ priority: "low" });
  ok("the Inbox refuses a low priority", !InboxIngest.safeParse(lowPriority).success);
  // @ts-expect-error payload is required (the old type made it optional; the Inbox requires it).
  const noPayload: InboxEvent = { form_type: "fly_witus_bug", priority: "normal" };
  ok("the Inbox refuses a missing payload", !InboxIngest.safeParse(noPayload).success);

  // 3. The help-bubble event carries no user agent, and passes the Inbox.
  const feedbackEvent = feedbackInboxEvent({
    submissionId: "fb_1",
    type: "bug",
    message: "it broke",
    pageUrl: "https://fly.witus.online/flights",
    userAgent: USER_AGENT,
    submitterEmail: "pilot@example.com",
  });
  ok("help-bubble event has no user agent", !JSON.stringify(feedbackEvent).includes(USER_AGENT));
  ok("help-bubble event passes the Inbox", InboxIngest.safeParse(toInboxContract(feedbackEvent)).success);

  // 4. The sender signs the shaped body, and logs a refusal with form_type and status only.
  const realFetch = globalThis.fetch;
  const realWarn = console.warn;
  const warnings: unknown[][] = [];
  let sentBody = "";
  console.warn = (...args: unknown[]) => {
    warnings.push(args);
  };
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    sentBody = String(init?.body ?? "");
    return new Response('{"ok":false}', { status: 400 });
  }) as typeof fetch;
  try {
    const result = await sendInboxEvent(event({ submitter_name: "   " }), {
      url: "https://inbox.invalid/api/ingest",
      secret: "x".repeat(32),
      sourceSlug: "fly-witus",
    });
    const sent = JSON.parse(sentBody) as Record<string, unknown>;
    ok("the signed body has no blank name", !("submitter_name" in sent));
    ok("the signed body passes the Inbox", InboxIngest.safeParse(sent).success);
    ok("a 400 comes back as not ok with its status", !result.ok && result.status === 400);
    const logged = JSON.stringify(warnings);
    ok("the refusal is logged once", warnings.length === 1, logged);
    ok("the log names form_type and status", logged.includes("fly_witus_bug") && logged.includes("400"));
    ok(
      "the log carries no email, name or response body",
      !logged.includes("pilot@example.com") && !logged.includes("Pat Pilot") && !logged.includes('{"ok":false}'),
      logged,
    );
  } finally {
    globalThis.fetch = realFetch;
    console.warn = realWarn;
  }

  console.log(
    failures === 0
      ? `\n✅  ${checks} checks passed\n`
      : `\n❌  ${failures} of ${checks} checks FAILED\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

void main();
