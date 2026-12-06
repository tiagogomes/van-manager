# Van Manager

A mobile-friendly, installable web app for a paragliding club's shared van. Built with React/Vinext and a Cloudflare D1 database, hosted through Sites. No separate Vercel, Neon or Firebase account is needed for the hosted version.

## First use

1. Open the private deployed Site while signed into your ChatGPT account.
2. Select **Set up the club**. Enter the club name, actual odometer reading, key location and a shared password of at least 12 characters.
3. Open **Settings** and replace the example rates (EUR 5 per lift; EUR 0.18 fuel/km; EUR 0.12 usage/km) with your club's rates.
4. Review the app before changing the Site's audience to public. The initial deployment is owner-only. Public hosting is necessary for anonymous status checks and shared-password access without ChatGPT accounts. Complete initial setup while owner-private: the initial setup endpoint trusts a platform-authenticated user, and the platform's private access boundary restricts that user to the owner.
5. Associates can install from their browser's **Install app** or **Add to Home Screen** menu. HTTPS is required in production. The app requires connectivity for operational data; offline navigation shows an explanatory screen.

## Club workflow

- **Bookings:** Request local lifts or an away trip with organiser, destination/area and first/last calendar days. Requests confirm immediately; overlapping live bookings are blocked. A reservation can be cancelled before it starts. There is no separate approval role.
- **Start:** Record the entry odometer. One usage can be active at a time. The entry cannot be below the last van reading.
- **Local lifts:** Record each lift separately with named pilots, exactly one driver, and optional supporters. Only pilots pay, with cash or one raffle ticket per lift. Record each payment while the usage is active. Drivers/supporters can change roles between lifts. Names identify people; use consistent names across lifts.
- **Trips:** Enter all paying passengers and an optional designated driver at departure. The designated driver is exempt, and an agreed driver fee is included in the passenger split. Without a designated driver everyone pays. The roster and fee are fixed when starting.
- **Fuel:** During active usage, register the payer, amount, odometer, optional litres and receipt reference. Choose personal funds, van cash, or a split. The club repays only the personal advance; receipt amounts are not added on top of the indexed passenger fuel charge. The Expenses ledger tracks reimbursement status.
- **Finish:** Record the return odometer and key handover. The key location defaults to the previous location. The return odometer cannot be below entry or any fuel-filling reading.
- **Settle:** Completed usage shows each passenger's charge, payment status, driver payout and fuel claims. Download a text report or export all records as JSON.

## Accounting

All payable amounts are stored in euro cents. Cash lift charges include only cash-paid or unpaid lifts. Each ticket-paid lift contributes exactly one ticket and no monetary amount. A trip's fuel component is rounded to cents (`distance × saved fuel rate`), as is its usage component. Add the agreed driver fee and divide among non-driver passengers. Remainder cents are assigned in roster order so individual charges sum exactly to the total. The driver receives the agreed fee; the remaining trip revenue belongs to the club. Supporter exemptions apply to local lifts.

Rates are copied at booking time. Later changes apply only to new bookings. Only the personally advanced portion of a fuel receipt creates a reimbursement claim; this app does not net claims or driver payouts against a passenger's charge. Payment and reimbursement toggles are bookkeeping only: they do not move money. Completed usage records are retained; they are not editable beyond payment/reimbursement status in this first version.

## Access and data

Anonymous API responses contain only club name, availability, active mode and expected return. Key location, passenger names, costs, organisers and booking details require the club password. Password hashes use salted PBKDF2-SHA256 (100,000 iterations); session cookies are HttpOnly, SameSite=Strict and Secure over HTTPS, with seven-day expiry. Login attempts are limited per platform-provided IP. State changes require a same-origin request and a current state version, preventing lost concurrent updates. Every unlocked associate has the same management permissions, including settings; there is no separate administrator role. Password changes currently leave existing sessions valid until logout/expiry. Forgotten-password recovery requires maintenance by the Site owner.

The shared state is stored in a versioned D1 record. This suits a small club; very large histories should be moved to normalized tables and paginated endpoints before the record approaches D1's row limit. JSON export is a portable records copy, not an automated backup/restore service. Browser storage and service-worker caches never hold club records. Local QA records and database state are ignored by Git and never deployed.

## Optional automatic email

Configure `RESEND_API_KEY` and `EMAIL_FROM` as server-side environment secrets through Sites. The sender must be verified with Resend. Set the destination club email and enable automatic reports in Settings. Completed usage triggers a plain-text email with a stable idempotency key. Usage is saved before email is attempted; a failed email produces a visible message and can be sent using the manual email draft. The current version has no background email queue or automatic retry. Without sender credentials, downloadable reports and `mailto:` drafts work without an email service. Resend may have its own service costs/limits.

## Development on Windows

Requires Node.js 22.13+ (tested with 24), npm, Git and tar. From this directory:

```powershell
node C:/Users/Tiago/.codex/plugins/cache/openai-curated-remote/sites/1.1.7/scripts/install-dependencies.mjs
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_rapid_mole_man.sql
npm run dev -- --port 5173
```

Apply the local migration once per new local database. Local sign-in uses the starter's simulated ChatGPT sign-in, never production identity. Development and production databases are separate. Do not copy `.wrangler`, `.env*`, or `.sites-runtime` to production.

## Verification

```powershell
node node_modules/typescript/bin/tsc --noEmit
node --experimental-strip-types --test tests/accounting.test.ts
```

`scripts/test-workflows.mjs` exercises the HTTP API against a **fresh disposable local database** with the dev server running. It creates fictitious QA records and a temporary QA password, and refuses to run against an initialized club. Do not run it on a live club database. It covers shared login, privacy, booking conflicts, optimistic concurrency, odometer limits, lift roles, fuel, key handover and settlements. The six accounting tests cover exact splits, no-driver trips, exempt roles, fuel separation, fractional-cent rates and historical pricing. Browser checks cover public/member screens and the mobile booking/report layouts.

## Aboua branding and languages

The supplied club logo is preserved in `public/aboua-logo-short.png`; its ladybird detail is used for installation icons. The visual identity uses the club's red, charcoal and white. `node scripts/create-brand-assets.mjs` regenerates the icons and default Portuguese manifest from that asset.

Portuguese from Portugal (`pt-PT`) is the default. The always-visible PT/EN selector changes the interface, accessibility labels, dates, currency formatting, validation messages and manual reports. The preference is stored on the current device. Associate names, destinations, key locations and other club-entered content are never automatically translated. Automatic report emails use the language selected by the person finishing that usage; without a language header they default to Portuguese. Offline navigation also uses the last selected language when the service worker has received that preference.

Run both accounting and language checks with:

```powershell
node --experimental-strip-types --test tests/accounting.test.ts tests/language.test.ts
```


## Whole-day reservations

New bookings store inclusive first and last days as YYYY-MM-DD values, without a time or timezone offset. A single-day booking uses the same value for both fields. The first and last days are both occupied, so 12–14 December conflicts with another booking on the 12th or 14th; the next free day is the 15th. Active and reserved usages block new reservations. Cancelling a booking or completing a usage releases its dates.

The server validates real calendar dates, ordering, non-past start days and overlapping ranges. Versioned D1 writes also prevent competing concurrent requests from both succeeding. Usage can start only within its reserved day range, and starting records a separate timestamp without changing the booked days. Actual lift/fuel/start/finish event timestamps are retained for the logbook.

Existing timed records remain intact. For availability, their occupied calendar days are interpreted in Europe/Lisbon, respecting the earlier exclusive end timestamp and daylight saving. Dates appear under the organiser in upcoming lists on all screen sizes.

Run the 15 unit checks with:

~~~powershell
node --experimental-strip-types --test tests/accounting.test.ts tests/language.test.ts tests/bookings.test.ts
~~~

After scripts/test-workflows.mjs initializes a fresh disposable local QA database, scripts/test-booking-days.mjs adds boundary, invalid-date, start-day and simultaneous-request checks. Both scripts refuse remote hosts. Their fictitious QA bookings must never be copied into production.


## Per-lift payments, tickets and van cash

Each pilot on each lift has an independent payment status: Unpaid, Cash received, or Raffle ticket. Update it during active usage or after completion. Drivers and supporters remain exempt. The summary distinguishes cash collected, the number of tickets used, and the remaining cash due. **One ticket pays one lift. Tickets have no euro value, never create cash income, and are excluded from monetary charge totals.** Changing the cash price does not change the ticket count. This is a manual ticket collection count, without a separate ticket inventory.

Cash receipts enter the shared van cash ledger and carry over between usages. Fuel can be paid entirely with this balance, entirely by an associate, or with a split. The receipt always retains its full total, but only the amount personally advanced needs reimbursement. For example, a EUR 10 receipt funded with EUR 6 of van cash leaves EUR 4 to reimburse. Fuel funded entirely with van cash has no reimbursement action. Marking a personal claim reimbursed records settlement outside the van cash ledger. Trip passenger payment markers also remain separate from this lift-cash ledger.

Open Expenses → Count / reconcile cash to record the physical opening balance, count corrections, or cash handed to the club, with a reason. The ledger records signed receipt, correction, fuel and count-adjustment entries. Payment corrections reverse previously recorded cash. A correction cannot make the balance negative after that cash has been spent. Cash receipt updates are idempotent and all ledger/receipt updates use the existing versioned database write, preventing concurrent overspending. These actions record bookkeeping; they do not transfer money.

Older paid flags remain settled as Paid previously and do not invent cash receipts. Older fuel records default to zero van cash and retain their original reimbursement amount. On first use, count any cash already physically in the van. JSON exports include the cash ledger. Reports in PT/EN list per-lift payments, ticket counts, cash receipts, fuel funding and actual reimbursement amounts separately.

Run all 25 unit checks with:

~~~powershell
node --experimental-strip-types --test tests/*.test.ts
~~~

After scripts/test-workflows.mjs initializes a fresh local QA database, scripts/test-cash-workflows.mjs covers active per-lift payments, tickets, idempotency, split/full fuel funding, actual reimbursements, corrections, cross-usage cash, simultaneous fuel requests, physical counting and public privacy. Local QA records must never be copied into production.
