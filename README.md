# Carrinha Aboua · Van Manager

An installable web app for the shared van of Aboua Aboua Parapente.

**App:** [van-manager-flight-club.boiledpenny4.chatgpt.site](https://van-manager-flight-club.boiledpenny4.chatgpt.site)
**Source:** [tiagogomes/van-manager](https://github.com/tiagogomes/van-manager)

Portuguese from Portugal is the default, with a persistent PT/EN selector. Public visitors can see availability. The shared club password unlocks bookings, the key location, usage records and accounting.

## Using the app

- **Bookings:** Reserve inclusive first/last calendar days. A booking for 12–14 December occupies all three days. Overlapping reserved/active usages are rejected on the server, including competing simultaneous requests. Cancelled and completed usages release their dates.
- **Start usage:** Record the entry odometer. One usage can be active at a time, and it can only start within its reserved day range.
- **Passenger suggestions:** The committee manages Settings → Passenger list, with one name per line (up to 500 names). Passenger, driver and supporter fields suggest these names for trips and lifts. Booking organiser and key-holder/location fields use the same suggestions, while allowing other names and storage locations to be entered. Anyone can still type a guest name; this does not add the guest to the directory. Renaming or removing a suggestion leaves historical usage and payment records unchanged. The list is visible only after member login and included in JSON exports.
- **Local lifts:** Record the pilots, an optional non-flying driver and any supporters on each lift. If everyone flies, select Pilot for everyone: all pilots pay and the group must arrange to retrieve the van from the top. A designated non-flying driver and supporters are exempt. Each pilot can be marked unpaid, cash received, or paid with one raffle ticket while the usage is still active.
- **Edit a recorded lift:** Use **Edit passengers** on an active or completed lift to add/remove people or change roles. Existing pilots keep their payments; new pilots start unpaid. Before removing or changing a paid pilot, return any cash or raffle ticket and mark that lift payment unpaid. Existing cash correction safeguards prevent reversing cash already spent. The extra-trip group and other lifts are unaffected.
- **Minimum lift charge:** The committee sets a minimum number of pilot fares per ascent (1–40; default 1). The saved booking rates include this minimum. With fewer pilots, divide `minimum × lift price` among all pilots, with remainder cents assigned in roster order. With enough pilots, each pays the normal fare. Drivers/supporters are exempt. Below the minimum pilot count, only cash payments are accepted. Raffle tickets are available only when the minimum is met. Passenger edits that would leave retained raffle payments below the minimum are rejected until those tickets are returned and marked unpaid. Previously recorded tickets remain visible for correction; they are not erased automatically. Tickets have no monetary value and add no van cash. If a passenger edit changes a pilot’s already-paid cash share, refund and mark affected cash payments unpaid before editing, then collect the revised amounts. Existing bookings keep their previous pricing.
- **Tickets:** One ticket pays one lift. Tickets are counted separately, have no monetary value and never increase van cash. This is a manual collection count, without a separate ticket inventory.
- **Optional return trip on a lifts day:** Enable it when starting the lifts usage, enter the starting place and select that trip’s own group and optional driver fee. Record odometers on departure, arrival at the flying site, departure from the site and final return. Only outbound + return distance is charged to that group; mountain lift kilometres are excluded. Lift rosters, cash and raffle tickets remain separate. The designated trip driver is exempt from that trip split; their lift role is recorded independently. Trip payment markers and driver payout are recorded after completion, outside the lift cash ledger. A return trip can be completed even if no lifts were made.
- **Trips:** Record the paying passengers and an optional designated driver at departure. The driver is exempt, and an agreed driver fee is included in the passenger split. Without a designated driver everyone contributes.
- **Fuel:** Choose personal funds, van cash, or a split. The full receipt is retained, but only the associate's personal advance needs reimbursement. A EUR 10 receipt funded by EUR 6 of van cash leaves EUR 4 to reimburse. Fuel receipts do not add another passenger fuel charge.
- **Van cash:** Cash received for lifts enters a shared ledger and carries between usages. Fuel spending reduces it immediately. Expenses → Count / reconcile cash records an opening count, corrections or cash handed to the club, with a reason. Corrections cannot make the balance negative after cash has been spent.
- **Finish:** Record the return odometer and key handover. The key location defaults to the previous one. Readings cannot go backwards.
- **Reports:** Track outstanding payments and reimbursements, download a usage report, prepare an email draft or export club records and the cash ledger as JSON.

Rates are copied at booking time. Trip fuel and usage components are rounded to cents before splitting; remainder cents are assigned in roster order so charges sum exactly. Ticket-paid lifts are excluded from monetary charge totals. Payment markers record bookkeeping and do not transfer money. Marking a reimbursement paid records settlement outside the van cash ledger. Trip passenger payment markers also remain separate from lift cash receipts.

Existing paid records remain settled without inventing cash receipts. On first using the cash ledger, count the money already physically in the van. Associates use the existing shared password for bookings and operational records. Club settings and password management require the separate committee profile and password. Sessions expire after seven days; changing a profile password revokes its existing sessions.

## Hosting and data

The production app runs on Sites using a Cloudflare Worker and a shared D1 database. No separate Vercel, Neon or Firebase account is required for this deployment. `.openai/hosting.json` identifies the existing Site and its `DB` binding. The production database is independent of this repository and local development data.

GitHub stores the source and runs validation on pushes and pull requests. **A GitHub push does not automatically deploy the Site.** Publish application changes through the Sites build/source/deployment workflow, preserving the existing Site ID and database binding. The owner manages the Site audience through Sites; public hosting allows status checks and shared-password access without a ChatGPT account.

Initial club setup must be completed while the Site is owner-private. The deployed club has already been initialized; share its existing club password only with associates. For initial committee setup, sign in with ChatGPT using the account that originally configured the club, then choose **Create committee access** and set a different password (12–200 characters). Share that password only with committee members. Subsequently choose **Club committee** in the login profile selector. For a new installation, keep it private, complete setup, confirm rates/odometer/key location and then enable public access.

Anonymous API responses contain club name, availability, active mode, expected return and setup capability flags. Only the original signed-in club owner receives the committee bootstrap capability. All club records require a server-validated session. Passwords use salted PBKDF2-SHA256; cookies are HttpOnly, SameSite=Strict and Secure over HTTPS. Requests changing data require a matching origin and current state version. The service worker stores only the language preference, never club records. Operational use requires an internet connection.

The database stores a versioned club record suited to a small club. Before very large histories approach D1's row limit, move histories and ledger entries to normalized, paginated tables. JSON exports provide a portable records copy; automated backup/restore is not currently configured. Forgotten-password recovery requires maintenance by the Site owner.

## Optional automatic email

Downloadable reports and email drafts work without an email provider. For automatic reports, configure these **server-side Sites secrets**:

```text
RESEND_API_KEY
EMAIL_FROM
```

Use a verified Resend sender, set the club destination email in Settings and enable automatic reports. Emails use the language of the person finishing usage. Usage is saved before email is attempted. Failures are reported visibly; this version has no background email queue or automatic retry. Keep real credentials out of Git and client code.

## Development

Requires Node.js 24+, npm, Git and tar. `.nvmrc` selects Node 24. From a clone:

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_rapid_mole_man.sql
npm run dev -- --port 5173
```

Apply the local migration once per new local database. Open `http://localhost:5173`. First-time local setup uses the starter's simulated ChatGPT sign-in at `/signin-with-chatgpt?return_to=/`; it is excluded from production builds. Local and production databases are separate. `.wrangler/`, `.sites-runtime/`, output archives and real environment files are ignored by Git.

The supplied wordmark is `public/aboua-logo-short.png`. `node scripts/create-brand-assets.mjs` regenerates installation icons from its ladybird detail. Translations are in `lib/translations.json`; date-only booking logic and cash accounting live in `lib/bookings.ts` and `lib/cash.ts`.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

The 25 unit tests cover exact splits, driver/supporter exemptions, inclusive booking dates, legacy timed bookings, per-lift payments, ticket counts without monetary values, fuel funding, actual reimbursements, cash corrections, carryover and PT/EN reports. GitHub Actions runs type checking, tests and a production build on `main` and pull requests.

The following HTTP checks require a **fresh disposable local database** with the development server running:

```sh
node --experimental-strip-types scripts/test-workflows.mjs
node --experimental-strip-types scripts/test-booking-days.mjs
```

For the cash workflow instead, run `test-workflows.mjs` on a fresh database and then:

```sh
node --experimental-strip-types scripts/test-cash-workflows.mjs
```

These scripts refuse non-local hosts and create fictitious QA journeys and a test-only password. They must never be run against or copied into a live club database. Browser QA covers public/member screens, date-only bookings, per-lift payments, split fuel funding and mobile layout in PT/EN.

