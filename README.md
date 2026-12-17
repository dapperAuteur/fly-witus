# Fly WitUS

Pre-flight checklist + flight log for Part 107 drone operators. Offline-first PWA, free for solo pilots, paid plans add cloud sync, groups, and shared mission feeds for crews and BVC partners.

🌐 **Live**: <https://fly.witus.online>

![Fly WitUS](https://res.cloudinary.com/devdash54321/image/upload/v1760659304/logos/flywitus-platypus-logo.png)

## What it does

- **Pre-flight checklist** — 8 sections, 50+ items aligned to 14 CFR Part 107
- **Flight log** — multi-flight per mission, battery voltage, takeoff/landing, free-text notes
- **PDF export** — jsPDF, FAA-rubric-ready, no print dialog (works in iOS Safari)
- **Offline-first** — service worker + IndexedDB outbox; flush on reconnect
- **Live weather** — NOAA gridpoint forecast, ZIP→lat/lon via free Census geocoder
- **Personal minimums** — set your own wind, gust, crosswind, and cloud-cover limits; every pre-flight checks the forecast against them. A limit the forecast can't report shows as *unchecked*, never as passing.
- **Pre-flight risk assessment** — PAVE-structured score (Pilot, Aircraft, enVironment, External pressures) with the reason for every flagged factor and a recommended action. Advisory only.
- **Sunrise / sunset / civil twilight** — computed on-device from your launch location, no network needed; feeds the daylight-margin check
- **Flight time** — elapsed time fills in from launch/landing (midnight crossings handled), mission totals every flight
- **Photo attachments** — Cloudinary unsigned upload, embedded in PDF
- **Aircraft profiles** — per-pilot inventory, quick-load on new mission. Mark a profile as a **manned aircraft** and it gets a manned pre-flight checklist instead of the drone one; your POH/AFM checklist stays authoritative.
- **Custom checklist items** — add your own items to any aircraft profile; they append to that aircraft's checklist and travel into the PDF
- **IMSAFE** — the pilot-fitness check, recorded with the flight and fed into the risk score. An unanswered IMSAFE counts as *not assessed*, never as a pass.
- **Documents locker** *(feature-flagged)* — pilot credentials and aircraft documents with expiry reminders. A reminder tool, **not** a compliance check.
- **Magic-link auth** — no passwords, no OAuth (Better Auth + Mailgun)
- **Cloud sync** — signed-in missions persist to Postgres (Neon)
- **Account self-service** — change email (verified), export your data (JSON), sign out everywhere, delete account — all from **Dashboard → Account**
- **Groups** *(paid)* — invite a crew, share missions to a feed, post flight requests for footage
- **Group meetups** *(paid)* — Doodle-style scheduling: propose times, collect availability, finalize, add to calendar (ICS) + email reminders
- **Help center** — searchable in-app docs at `/help` + a floating help bubble for bug reports/feedback (stored, emailed to admin, and pushed to the WitUS Inbox/Triage bus)
- **Dark mode** — follows your OS color scheme across the whole app
- **BVC fields** — episode, course slug, partner institution, academic purpose for primary-source flights
- **Stripe + CashApp** — card subscription/lifetime via Stripe; manual CashApp activation flow
- **Admin panel** — KPI dashboard, user/tier management, lifetime slot counter, promo CRUD with auto-created Stripe coupons, feedback triage queue

## Plans

- **Free** — solo, localStorage-only, full checklist + PDF + offline. No sign-in required.
- **Cloud Monthly** — $10.60/mo. Multi-device sync + groups + flight requests.
- **Cloud Annual** — $103.29/yr. Same as Monthly, save ~$24.
- **Lifetime** — $103.29 one-time (100 standard slots, then closed unless re-opened by promo). Card via Stripe or `$Centenarian` on CashApp.

See [pricing](https://fly.witus.online/pricing).

## Managing your account (self-service)

Everything below is self-serve from **Dashboard → Account** — no need to email an admin. Full walkthrough lives in the in-app help: [/help/account-management](https://fly.witus.online/help/account-management).

- **Sign-in is passwordless.** Enter your email, click the magic link we send (expires in 15 min). There's no password to set or reset.
- **Change email** — request a change and confirm via a link sent to the *new* address; your old email stays active until you click it.
- **Export my data** — download a JSON file of your profile, missions (with flights + photos), aircraft profiles, and group memberships.
- **Sign out of Fly WitUS on all devices** — invalidate every active Fly WitUS session (use this on a lost/shared device); sign back in with a fresh magic link. It does not sign you out of WitUS or other WitUS apps.
- **Delete account** — type `DELETE` to confirm; permanently removes your account and cloud data (missions, photos, aircraft, and any groups you own). Locally-stored missions on your device are unaffected.

Need help or hit a bug? Use the **help bubble** (bottom-right on any page) — works signed-in or out — or browse the searchable docs at [/help](https://fly.witus.online/help).

Reference (endpoints + data-deletion semantics): [docs/account-management.md](docs/account-management.md).

## Tech

- **Framework**: Next.js 15 (App Router) on Vercel
- **DB**: Neon Postgres + Drizzle ORM
- **Auth**: Better Auth (magic-link) + optional "Sign in with WitUS" (ecosystem OIDC)
- **Email**: Mailgun via `mg.witus.online`
- **Payments**: Stripe (card) + CashApp (manual)
- **Media**: Cloudinary (unsigned widget)
- **PDF**: jsPDF
- **PWA**: Serwist + IndexedDB outbox
- **Cron**: Vercel Cron (daily CashApp SLA reminder + meetup reminders)
- **Error monitoring**: Better Stack via `@sentry/nextjs` (Better Stack ingests the Sentry protocol); off until a DSN is set
- **Theme**: OS-driven light/dark via semantic CSS tokens (Tailwind v4)

## Local development

```bash
git clone https://github.com/dapperAuteur/fly-witus.git
cd fly-witus
npm install
cp .env.example .env.local        # fill in real values
vercel env pull                    # if linked to Vercel project
npm run db:migrate                 # apply Drizzle migrations
npm run dev                        # http://localhost:3000
```

**Feature flags:** `NEXT_PUBLIC_FEATURE_DOCUMENTS_LOCKER` must be exactly `true` to expose `/documents`. Unset, the route 404s. It stays off until a qualified pilot/CFI has reviewed the rule logic — the locker asserts which documents an operation involves, and that is not something to ship on our own reading of the regulations.

Required env: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ADMIN_EMAIL`. Stripe / Mailgun / Cloudinary / CashApp env are optional for local dev — features they back surface a friendly fallback when their env is absent.

Production migrations run on every merge to `main` that adds one: [docs/01-operations.md](./docs/01-operations.md) has the workflow, the secret it reads and the manual fallback.

### Error monitoring (Better Stack)

Crash reporting runs through `@sentry/nextjs`, pointed at a **Better Stack** source (Better Stack ingests the Sentry protocol, so the SDK and the "DSN" are Sentry's; the destination is not). It is **completely inert until a DSN is set**: `sentry.server.config.ts`, `sentry.edge.config.ts`, and `src/instrumentation-client.ts` each skip `Sentry.init()` when their DSN env var is empty, so no init, no network calls, and no behaviour change in local dev or on a deploy without the vars.

Every event passes through `src/lib/sentry-scrub.ts` before it leaves the process. That pass strips the pilot's email, IP, and username; drops request cookies, bodies, and the `Cookie` / `Authorization` headers; and redacts magic-link tokens, `/join/<inviteCode>` codes, signed email-change tokens, JWTs, Stripe keys, connection strings, and env-var-shaped secrets out of free text. It deliberately **keeps** 21-char `nanoid()` resource ids and route paths, because a report with those stripped is not worth having.

```bash
npm run check:scrub    # asserts a worst-case event serializes with no secret in it
```

Tracing and session replay are set to a 0 sample rate (errors only). Env vars live in `.env.example`; provisioning the DSN is `plans/user-tasks/24-bam-betterstack-sentry-dsn.md`.

## Ecosystem SSO ("Sign in with WitUS")

Fly WitUS is an OIDC client of the ecosystem IdP at `accounts.witus.online` (Better Auth
`genericOAuth`, `providerId: witus`). Single-tenant on one WitUS-branded host, so there is no
per-tenant gate: **the whole feature is dark unless `WITUS_OIDC_CLIENT_ID` is set**, and a deploy
without it behaves exactly as it did before — magic link only, no button, no probe, local sign-out.

**"Continue as ⟨name⟩".** `/login` renders the magic-link form immediately and, in parallel, asks the
IdP's `/api/ecosystem/session` (CORS, credentialed, 4s timeout) whether this browser already holds a
WitUS session. If it answers, the button relabels itself from "Sign in with WitUS" to
"Continue as ⟨name⟩". **A blocked, failed, or timed-out probe is completely invisible** — no error,
no spinner, no layout shift. That is the designed state under Safari ITP and Firefox Total Cookie
Protection, where the IdP's cookie never rides along as a third-party cookie. The name is display
copy from a cross-origin response and **is never a credential**: identity is established only by the
OIDC code flow the click starts. A one-shot marker (`sessionStorage` + `?sso=tried`, written *before*
the redirect) keeps a stale IdP session from looping the visitor, and the five OIDC "needs a human"
error codes return them to `/login` with no error page instead of Better Auth's raw
`/api/auth/error`.

**Sign out vs. Sign out of WitUS everywhere** (BAM, 2026-10-29, witus task 128 option (b)).
**Sign out** in the nav ends only Fly's session; you stay signed in to WitUS, so the next "Sign in
with WitUS" goes straight in. When this deploy is a configured WitUS client, the nav also offers
**Sign out of WitUS everywhere** (desktop: in the menu under your email; mobile: under Sign out), with
the help text "Also signs you out of WitUS. Other WitUS apps you are signed in to stay signed in
until you sign out of them." **Order is the safety property:** the local session is destroyed
first, then the browser is handed to the IdP's `oauth2/endsession` with `client_id` and a
`post_logout_redirect_uri` back to this origin. An IdP that is unreachable or refuses the logout
still leaves you signed out here.

Both endpoints are derived on the server from the one discovery URL this app is already configured
with, so `accounts.witus.online` is named in a single place. Design + reasoning:
[src/lib/silent-sso.ts](src/lib/silent-sso.ts); resolution in [src/lib/env.ts](src/lib/env.ts).

```bash
npm run verify:sso    # exercises the probe decision, parsing, and the derived IdP URLs
```

Env: `WITUS_OIDC_CLIENT_ID`, `WITUS_OIDC_CLIENT_SECRET`, `WITUS_OIDC_DISCOVERY_URL` (see
`.env.example`). The redirect URI the IdP expects is `{BETTER_AUTH_URL}/api/auth/oauth2/callback/witus`.

## API surface (signed-in users)

| Method | Path | Purpose |
|---|---|---|
| GET / POST | `/api/missions` | List user missions / save new |
| PUT / DELETE | `/api/missions/[id]` | Update / delete |
| GET / PATCH | `/api/profile` | Read / edit display name, cert, home location |
| POST | `/api/account/email` | Request email change (verification link to new address) |
| GET | `/api/account/email/verify` | Apply a verified email change |
| GET | `/api/account/export` | Download all your data as JSON |
| DELETE | `/api/account/sessions` | Sign out of Fly WitUS on all devices |
| DELETE | `/api/account` | Delete account + cloud data (typed confirm) |
| GET / POST | `/api/aircraft-profiles` | List / create aircraft |
| GET / POST | `/api/documents/credentials` | List / add pilot credentials *(flagged)* |
| PATCH / DELETE | `/api/documents/credentials/[id]` | Edit / remove |
| GET / POST | `/api/documents/aircraft` | List / add aircraft documents *(flagged)* |
| PATCH / DELETE | `/api/documents/aircraft/[id]` | Edit / remove |
| PATCH / DELETE | `/api/aircraft-profiles/[id]` | Edit / remove |
| GET / POST | `/api/groups` *(paid)* | List user's groups / create |
| GET / PATCH / DELETE | `/api/groups/[id]` *(member)* | Dashboard payload / owner edit / delete |
| POST | `/api/groups/join` *(paid)* | Accept invite code |
| POST | `/api/groups/[id]/share-mission` *(member)* | Share own mission to group |
| GET / POST | `/api/groups/[id]/requests` *(member)* | List / create flight requests |
| POST | `/api/groups/[id]/requests/[r]/claim` *(member)* | Claim open request |
| POST | `/api/groups/[id]/requests/[r]/complete` *(claimant)* | Link mission, auto-share, notify requester |
| GET / POST | `/api/groups/[id]/requests/[r]/comments` *(member)* | Thread |
| GET / POST | `/api/groups/[id]/meetups` *(member)* | List / create meetups |
| GET / PATCH / DELETE | `/api/groups/[id]/meetups/[m]` *(member; manage = creator/owner/admin)* | Detail / finalize-cancel-edit / delete |
| POST / DELETE | `/api/groups/[id]/meetups/[m]/options[/[o]]` *(member)* | Propose / remove a candidate time |
| PUT | `/api/groups/[id]/meetups/[m]/responses` *(member)* | Mark availability (yes/maybe/no) |
| GET | `/api/groups/[id]/meetups/[m]/ics` *(member)* | Calendar download for a confirmed meetup |
| POST | `/api/feedback` | Submit bug/feedback/question (auth optional) |
| POST | `/api/checkout` | Stripe Checkout session |
| POST | `/api/cashapp/request` | Submit CashApp activation request |
| POST | `/api/stripe/webhook` | Stripe event handler |
| GET | `/api/weather` | NOAA forecast for ZIP/lat-lon |

Public and unauthenticated: `GET`/`HEAD` `/api/health`. See [Uptime monitoring](#uptime-monitoring-apihealth).

## Admin (gated by `users.isAdmin`)

| Path | Purpose |
|---|---|
| `/admin` | KPI dashboard + recent activity |
| `/admin/users` | Search, paginate, change tier / admin flag |
| `/admin/cashapp` | Activate / reject CashApp queue + manual reminder trigger |
| `/admin/lifetime` | Standard 100-slot counter + reconcile against actual lifetime users |
| `/admin/promos` | CRUD lifetime-reopen + discount promos; Stripe coupon auto-created on save |
| `/admin/groups` | Read-only group inventory |
| `/admin/feedback` | Help-bubble submission queue with inline status triage |

Non-admins see 404 on `/admin/*` (no existence leak).

## Project structure

```
sentry.server.config.ts           # Sentry/Better Stack init, Node runtime (inert without a DSN)
sentry.edge.config.ts             # Sentry/Better Stack init, edge runtime
src/
├── instrumentation.ts            # Next register() per runtime + onRequestError
├── instrumentation-client.ts     # browser-runtime init + router-transition hook
├── app/
│   ├── (auth)/login/             # magic-link sign-in
│   ├── admin/                    # gated admin panel
│   ├── api/
│   │   ├── auth/[...all]/        # Better Auth
│   │   ├── missions/             # mission CRUD
│   │   ├── groups/               # groups + flight requests
│   │   ├── checkout/             # Stripe Checkout
│   │   ├── stripe/webhook/       # Stripe events
│   │   ├── account/              # email change / export / sessions / delete
│   │   ├── feedback/             # help-bubble submissions
│   │   ├── cashapp/request/      # CashApp manual activation
│   │   ├── health/               # public uptime check (real DB probe, never cached)
│   │   └── cron/                 # cashapp-reminder + meetup-reminders
│   ├── dashboard/                # user dashboard (incl. Account section)
│   ├── documents/                # documents locker (feature-flagged; 404s when off)
│   ├── groups/                   # group list/create/dashboard (+ meetups tab)
│   ├── _components/              # photo upload, personal-minimums panel, risk-assessment panel
│   ├── help/                     # searchable help center (/help + /help/[slug])
│   ├── join/[inviteCode]/        # invite landing
│   ├── pricing/                  # /pricing
│   ├── cashapp/request/          # CashApp request form
│   └── page.tsx                  # checklist (anon-friendly)
├── components/
│   ├── app-nav.tsx               # persistent global nav
│   ├── help-bubble.tsx           # floating feedback/help widget
│   └── site-footer.tsx
├── content/help/                 # help-doc source (typed, fuzzy-searchable)
├── db/
│   ├── client.ts                 # pg pool + drizzle
│   ├── schema/                   # auth, missions, commerce, groups, aircraft-profiles, feedback, meetups, documents
│   └── migrations/
└── lib/
    ├── env.ts                    # zod-validated env
    ├── auth.ts                   # Better Auth + magic-link
    ├── auth-client.ts
    ├── api-auth.ts               # requireUser / requireAdmin
    ├── tier.ts                   # requirePaidUser
    ├── mailer.ts                 # Mailgun + RFC-5322 normalization
    ├── stripe.ts                 # Stripe client + slot counter helpers
    ├── promos.ts                 # Stripe coupon + promotion-code sync
    ├── pdf.ts                    # jsPDF mission export
    ├── noaa.ts                   # NOAA + Census ZIP fallback (+ structured wind in knots)
    ├── solar.ts                  # sunrise/sunset/civil twilight — local math, no API
    ├── flight-time.ts            # elapsed-time arithmetic + mission totals
    ├── personal-minimums.ts      # pilot-set limits + crosswind components
    ├── risk-assessment.ts        # PAVE-structured pre-flight risk score
    ├── imsafe.ts                 # IMSAFE items + mission-record round-trip
    ├── documents-api.ts          # documents-locker validation + expiry classification
    ├── offline-outbox.ts         # IDB outbox for offline writes
    ├── checklist-data.ts
    ├── missions-store.ts         # auth-aware read/write
    ├── missions-api.ts / -queries.ts
    ├── groups-api.ts / -queries.ts
    ├── meetups-api.ts / -queries.ts  # group meetup scheduling
    ├── feedback-api.ts / -notify.ts  # help-bubble validation + fan-out
    ├── account-api.ts / account-tokens.ts  # self-service + signed email-change tokens
    ├── help-search.ts             # dependency-free fuzzy doc search
    ├── aircraft-profiles-api.ts
    ├── profile-api.ts
    ├── outbox-trigger.ts         # WitUS Outbox social-draft fan-out
    ├── outbox-mission-caption.ts
    ├── inbox.ts                  # WitUS Inbox push (shapes, signs, logs form_type + status)
    ├── inbox-contract.ts         # The Inbox's field limits + toInboxContract (npm run verify:inbox)
    ├── sentry-scrub.ts           # beforeSend PII/credential scrubber
    └── admin-notify.ts
```

## Uptime monitoring (`/api/health`)

Public, unauthenticated, and never cached. Point Better Stack (or any uptime monitor) at
`https://fly.witus.online/api/health`, **not** at `/`. The homepage can be served from the CDN cache
and answer 200 while Postgres is unreachable, so a green check on `/` proves only that the edge had
bytes. `/api/health` runs a real `select 1` against the database on every request.

| Condition | Status | Body |
|---|---|---|
| Database answered | `200` | `{"ok":true,"checks":{"db":"ok"}}` |
| Database unreachable, or the probe took longer than 4s | `503` | `{"ok":false,"error":"database_unreachable"}` |

- `GET` and `HEAD` both run the same real check, so a HEAD-only monitor gets the same meaning.
- The failure body is a fixed literal and the failure log is a fixed string. The underlying error is
  never echoed and never logged: a pg connection error carries the connection string, password
  included.
- Uncached at every layer: `force-dynamic`, `revalidate = 0`, `Cache-Control: no-store`, and a
  `NetworkOnly` rule in the service worker (`src/app/sw.ts`) so the PWA cannot serve a stale 200.
- Monitor config: alert on any non-200, keep the check interval at or above 30s (each hit opens a
  database round trip), and have the monitor **confirm a failure with at least one re-check**. A
  warm check answers in about 0.2s, but a cold serverless start plus a suspended Neon compute waking
  up can occasionally cross the 4s budget and return a one-off 503.

## Verification before launch

See [docs/launch/smoke-checklist.md](docs/launch/smoke-checklist.md) for the end-to-end pre-launch verification.

### Verification scripts

The safety-adjacent calculations carry their own harnesses. There is no test framework in this repo; these follow the existing `scripts/*.ts` + `tsx` pattern (as `check:scrub` does) and run standalone.

```bash
npm run verify:solar        # sunrise/sunset/twilight — 409 invariant checks, plus a table to cross-check
npm run verify:flight-time  # elapsed-time arithmetic, midnight crossings, the override rule
npm run verify:minimums     # crosswind trigonometry, classification bands, unknown-is-never-within
npm run verify:risk         # PAVE scoring, no-averaging rule, unassessed categories
npm run verify:documents    # expiry date boundaries, warning window, input validation
npm run verify:weather      # LIVE — sweeps 7 NWS gridpoints and prints structured-field coverage
```

`verify:weather` hits the live National Weather Service API and needs network. The rest are offline and deterministic.

`verify:solar` asserts invariants (internal symmetry, monotonicity with latitude, polar cases) rather than hardcoded almanac times, because writing expected sunset times from memory would be a guess dressed as a test. It prints a table of computed times for a human to cross-check against [USNO](https://aa.usno.navy.mil/data/RS_OneDay) — **that cross-check is a real step, not decoration.**

## Contributing

[CONTRIBUTING.md](https://i.witus.online/fly-witus-contributing)

## Issues

[GitHub issues](https://i.witus.online/fly-witus-issues-tracker)

## License

MIT — see [LICENSE](LICENSE).

## Acknowledgments

- Checklist aligned to 14 CFR Part 107
- Weather: NWS gridpoint forecasts (NOAA) + Census ZCTA geocoder
- Built by [BAM](https://brandanthonymcdonald.com) — Part 107 pilot, ed-tech founder
