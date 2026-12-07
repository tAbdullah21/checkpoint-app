# Version 3.10 checks

Run `npm run test:python` for the Python ranking tests and `npm test` for the Node bridge and application suite. Earlier test totals below are historical. See [Python matching](PYTHON-MATCHING.md).

## Release verification: 3.9.0

Half-star and optional-text behavior is covered in test/integration/half-star-ratings.test.js, including actual
INTEGER-to-REAL migration with dependent replies, votes and aspect details, all ten rating choices, blank or
omitted text, editing, malformed values, database checks, filters and histograms. Historical 3.8.1 results below
remain as release history; Current verification: 559 automated tests and 191 smoke checks passed; syntax and lint passed. Application coverage: 97.36% lines, 89.26% branches, 97.70% functions. No human usefulness result
or new browser visual certification is claimed.

## Release verification: 3.8.1

- Syntax and lint: passed.
- Automated unit/integration tests: 554 passed.
- Smoke checks: 191 passed.
- Application coverage: 97.37% lines, 89.32% branches, 97.69% functions. The new evaluation CLI is outside the
  coverage include paths, with independent unit and CLI integration tests in the automated suite.
- Recommendation usefulness: pending real participant feedback; no acceptance result is claimed.
- Browser/mobile visual acceptance: pending; the earlier browser binary could not be installed in this environment.

> Current release: 3.8.1. The automated suite now includes private-profile identity regressions and the human
> evaluation file/metric checks. The evaluation tests use artificial fixtures to check arithmetic, never as
> evidence that recommendations met the 70% target. See [the human protocol](RECOMMENDATION-EVALUATION.md).
> Browser/mobile acceptance remains pending. Historical accessibility, HTML and Lighthouse results later in
> this document describe earlier supplied release audits; they were not rerun for 3.8.1.

# Testing Checkpoint

Checkpoint is checked at six levels:

1. **Automated tests** (461, `node:test`): unit tests for the logic in `lib/` and `database/`, and integration tests that drive the running app through HTTP, the way a browser without JavaScript would.
2. **Test design:** boundary value analysis of every limit, basis path testing, and tests that check the architecture and the code's complexity ([below](#test-design)).
3. **Smoke test** (187 checks): one end-to-end walk through the whole site, kept and extended since the first version.
4. **Performance under load:** a load test with 25 members at once, and profiling of the server under that load ([below](#performance-under-load)).
5. **Release audits** with independent tools: the W3C HTML validator, axe-core, Lighthouse and Playwright screenshots.
6. **Documentation checks:** links, file names, settings and the traceability matrix are tested, and every UML diagram is parsed by Mermaid.

[REQUIREMENTS.md](REQUIREMENTS.md#6-traceability-matrix) maps every functional requirement to the tests that prove it.

## How to run

```bash
npm run check        # node --check on every JavaScript file
npm run lint         # ESLint, no errors or warnings allowed, functions up to a complexity of 15
npm test             # the 461 unit and integration tests
npm run coverage     # the same tests with line, branch and function coverage
npm run test:smoke   # the end-to-end smoke test (187 checks)
npm run load-test    # 25 members at once for 20 seconds (NFR-14)
```

`TEST_BASE_URL=http://localhost:3000 npm run test:smoke` runs the smoke checks against a server that is already running instead of starting its own; it creates a test account in that server's database.

### How the tests stay independent

- Every test file runs in its own process. An integration test file gets its own temporary SQLite database (`test/helpers.js`), starts the app on a free port and deletes the database afterwards, so the tests never touch `data/checkpoint.db`, ignore server settings such as `NODE_ENV=production` in a local `.env`, and can run in any order and at the same time.
- `restart.test.js`, `production.test.js` and `operations.test.js` start `app.js` as separate server processes, because a restart, start-up settings (`NODE_ENV`, `SESSION_SECRET`, `TRUST_PROXY`) and stop signals can only be tested that way. `load-test.test.js` runs the real load test for one second with three members.
- `upgrade.test.js` builds a database from the exact schema that 2.3 created (`test/fixtures/checkpoint-2.3-schema.sql`, copied from a real 2.3 database), fills it, and opens it with 2.4.
- Emails go to the in-memory development mailbox, so the password reset tests read the real email and follow its link; nothing is sent anywhere.
- No test depends on the clock or the machine's time zone. Order checks compare the page before and after an action, dates are worked out in the display time zone, and the reset link's 30 minutes are tested by moving its expiry in the database, not by waiting. Before the release the whole suite ran 20 times in a row, five times each with the machine clock in UTC, Asia/Riyadh, America/Los_Angeles and Pacific/Kiritimati (UTC+14), and passed every time; continuous integration repeats the last two.

## Automated suites

The older 2.4 baseline had 179 unit tests in 16 files and 280 integration tests in 21 files. Rows below include later additions; current totals are recorded in the release verification note. Files introduced in 2.4 are marked ★.

### Unit tests (`test/unit/`)

| File | Tests | What it proves |
| --- | --- | --- |
| `account.test.js` | 25 | Password rules (8+ characters with a letter and a number, and at most 72 bytes because bcrypt ignores the rest; 40 Arabic letters already take 80) and a message for each missing part; the six basis paths of `passwordErrors` ([below](#basis-path-testing)); bcrypt hashes with 10 rounds, and the same work for an unknown email as for a wrong password; browser and system names for the device list, including unknown ones; the data export: its format name, ISO 8601 dates, the security activity, reports and moderation decisions, and no password hash, reporters or moderators. |
| `architecture.test.js` ★ | 9 | The layer rules of [ARCHITECTURE.md](ARCHITECTURE.md#layers), read from every `require()`: models use no services or controllers, services use no controllers, controllers do not use each other, nothing loads `app.js`, and no requires form a cycle; the module tables list every file, say correctly which services stay away from the database, and the layer diagram has the right counts. |
| `assets.test.js` | 9 | Asset URLs change when the file changes; cover thumbnails get a `srcset` with the 240 px and 400 px versions, never an outdated thumbnail for a replaced cover, and escaped attributes; every cover in the real manifest has both sizes. |
| `compare.test.js` | 7 | Merging two taste DNAs; shared games and rating agreement (at most one star apart); recommendations only for loved games the other player does not track; empty libraries; the two-player radar uses one shared scale. |
| `consistency.test.js` ★ | 6 | Every value the database allows has words in `lib/` and nothing more: a sentence for each notification type, a label and a hint for each report reason, a label for each security event and each moderation decision; every icon name exists in the SVG sprite, and the sprite has no unused icons. |
| `docs.test.js` | 8 | The documentation checks described [below](#documentation-checks). |
| `mailer.test.js` ★ | 6 | Links start with `PUBLIC_URL` without a doubled slash, and fall back to this computer and the server's port; the development mailbox keeps emails newest first and hands out copies; in production nothing is kept and the log names the email but not the address; the reset and "password changed" emails greet the member by first name, put the link on its own line and say what to do if it was not them. |
| `moderation.test.js` ★ | 13 | `parseReport` accepts only the listed reasons (also refusing names such as `constructor` that every object has) and a note of up to 200 characters, an emoji counting as one; the suggested reason is the one most reporters chose; a queue item sums up its reports, lists each one for the moderator, links a reply to its place and links no private profile; a log entry reads well even after the moderator, the author or the game is gone. |
| `notifications.test.js` | 11 | The sentence and link for each kind of notification, private members as "A private member", a safe fallback for unknown types; messages from Checkpoint: a removed post with the rule it broke (without naming the moderator), the decision for a reporter, a security alert that links to the security activity; the bell badge shows 1–9 and "9+", never a negative or broken number. |
| `progression.test.js` | 13 | Experience points and levels, also for negative or missing numbers and very high levels; achievements unlock and cap at 100%; radar chart geometry; only icons from the sprite; stable avatar colours; stars, plurals and status labels; activity day labels. |
| `recommender.test.js` | 22 | Feature vectors have unit length; the closest game ranks first; the cold start falls back to top-rated games; 5★ ratings pull similar games up and 1★ ratings push them down; favourite genres count; known games are excluded; explanations name real shared traits; match percentages are bounded and ordered; `matchPercent` gives the same number as `scoreGame`; the game vectors are reused while the catalogue is the same and rebuilt when a field they come from changes; taste DNA and comparing players. |
| `security-activity.test.js` ★ | 5 | Each security event's words, browser and time; warnings only for what a member should recognise as their own doing; the lockout names the real number of attempts; phones get a phone icon; unknown events and browsers fall back safely. |
| `security.test.js` | 18 | The same-origin check (reads pass, same-site posts pass, cross-site posts and foreign `Origin` headers are blocked); the login limiter locks after five failures and unlocks after the window, counted per visitor and email address; the reset limiters allow three emails per address and twenty per visitor; reset tokens carry 256 random bits in 43 URL-safe characters, are never the same twice, are recognised by their shape before the database is asked, and only their SHA-256 hash is stored; the Content Security Policy, and that its hash matches the only inline script; `Strict-Transport-Security` only on secure connections; open-redirect protection. |
| `session-store.test.js` | 9 | The SQLite session store saves, reads, expires and renews sessions, and writes a new expiry only once it is more than a minute ahead; stores no member for guests or deleted accounts; lists a member's browsers with the current one first and signs out the others; removes sessions with the account; cleans up expired rows at most once an hour. |
| `text.test.js` | 12 | An emoji counts as one character, as in SQLite's `length()`, and shortening never cuts one in half; initials for emoji and Arabic names; SQLite UTC timestamps; relative times; calendar days in Saudi time; IANA time zone names with a fallback; text cleaning and `<time datetime>` values. |
| `wrapped-activity.test.js` | 6 | Wrapped statistics and player types; a feed sentence for every kind of activity; placeholder posters escape titles. |
| `steam-catalog.test.js` (3.7–3.8) | 16 | Steam asset paths become addresses only when they are Steam's own; trailer addresses; the game page showcase, including the year a game came to Steam and the source of its first release year (only known sources are kept); catalogue lines are parsed, repeats skipped, and the shipped file has about a thousand valid games with covers; the featured reel; the cover cache downloads once, notes where each cover came from and refreshes it in the background when the address changes, tries the next address, remembers missing covers and pauses after failures. |
| `catalog-sync.test.js` (3.7–3.8) | 11 | Store items become catalogue records (genre from the heaviest tag, adult games, software and DLC left out, trailers checked); first release years: Steam's original date, name matching against Wikidata items (edition words ignored, other numbers refused), the earliest matching date with its source, and the two hand-checked exceptions; the offline catalogue check. |
| `review-insights.test.js` (3.8) | 8 | The review details form (every malformed value refused), details on cards, the aspect breakdown, members against Steam players, reviewer badges. |
| `versus.test.js` (3.8) | 9 | Versus rounds (draw margins, rounds left out without data, the size of the win, bar lengths on a log scale), shared tags, the similarity percentage, the two-shape radar, the game a typed name means; the instant-navigation rules list only safe pages; tag spellings from Steam and the hand-picked games count as one tag. |

### Integration tests (`test/integration/`)

| File | Tests | What it proves |
| --- | --- | --- |
| `account.test.js` | 16 | The account page needs a login and returns to it afterwards; a sign-in lasts a day, or 30 days with "Keep me signed in", counted from the last visit; the device list marks this browser and signs out the others; a password change needs the current password, refuses weak or reused ones, keeps this browser signed in, signs out the others and is rate limited; the data export has everything and no password; deleting the account needs the password and the box, deletes everything and signs out everywhere; member pages are sent with `Cache-Control: no-store`. |
| `boundaries.test.js` ★ | 58 | [Boundary value analysis](#boundary-value-analysis) of every limit through the real forms; the `minlength` and `maxlength` of 17 form fields match the limits the server checks; malformed requests (no body, a JSON body, every field twice) to every guest and member form never cause a server error. |
| `community.test.js` | 31 | Member directory and search; follow, unfollow and no self-follow; helpful votes (not on your own review); lists: lengths in characters, owner-only changes, adding games without duplicates; **ranked lists**: moving up and down with and without JavaScript, refusing moves past the ends, ranks without gaps after a removal, owner-only arrows; the activity feed and its Following filter; private profiles. |
| `compare.test.js` | 7 | Compare tastes needs a login, shows shared games, agreement and swaps, sends you to your own profile, and answers 404 for unknown and private members; Who's playing lists the viewer first and leaves out private members. |
| `discovery.test.js` | 21 | For You cold start and personalisation; the match on game pages; players like you; Wrapped; similar games; tag search; the JSON API; real covers and placeholder posters. |
| `home.test.js` | 7 | The guest landing page with live numbers; the member dashboard: first steps for a new member, the #1 pick, "Continue playing" with Playing games first, the picker over top picks or the wishlist (the same games on the library page, never a finished one), the numbers and level. |
| `library-profile.test.js` | 9 | Library add, update and remove with feed events; unknown statuses; the four-favourite limit; profile validation that explains every problem and keeps what was typed; favourite genres reach the recommendations. |
| `load-test.test.js` ★ | 4 | The load test's statistics (nearest-rank percentiles, summaries in any order, its options); a one-second run with three members serves every request and removes its database afterwards. |
| `moderation.test.js` ★ | 16 | **Reporting:** guests are asked to log in; the form appears only on other people's posts; a listed reason and a short note are required; one report per member and post; 404 for posts that do not exist. **The queue:** only for moderators, with the role read on every request so taking it away works at once; every reason, most reported first; removing a review logs it and tells the author and the reporters without naming the moderator; removing needs the rule; keeping a reply tells only the reporter; a second decision on the same post is refused; a moderator's own posts are left to another moderator; an author who deletes their account takes the words out of the log, but the decision stays. **`npm run admin`** grants, lists and revokes the role, and explains unknown addresses and commands. |
| `navigation.test.js` | 11 | Sign-up signs the member in; errors keep the name and email but never the password; one account per email regardless of capitals; "Log in" returns to the page it was clicked on (never to another website), also after a wrong password; logging out ends the session on the server; `aria-current` marks the current page. |
| `notifications.test.js` | 17 | **Replies:** guests are asked to log in; 1–300 characters with emoji counted as one; the "Reviewer" tag; only the reply author and the review author can delete a reply. **Notifications:** follows, helpful votes and replies notify the right member; undoing an action withdraws its notification; repeated actions stay one notification; nobody is notified about their own actions; private members stay anonymous; opening the inbox marks everything read. |
| `operations.test.js` ★ | 6 | The health check reports the version and a working database, never starts a session, and answers 503 when the database stops answering; a real server process that gets `SIGTERM` or `SIGINT` writes the write-ahead log back into the database file and exits with code 0, and one stopped in the middle of a sign-up turns new visitors away but finishes that sign-up. |
| `password-reset.test.js` ★ | 16 | **Asking for a link:** the login form links to it; the same answer whether or not an account uses the address; the address is checked, and the sent page shows only once; only a SHA-256 hash is stored; three requests per address (also for unknown addresses) and twenty per visitor in 15 minutes; the link starts with `PUBLIC_URL`, even when the request carries a forged `Host` header. **Using the link:** only the newest link works; no `Referer` and no caching; malformed and unknown tokens are refused; the password rules apply; links expire after 30 minutes; a reset changes the password once, signs out every device and emails the member; a member whose sign-ins were paused can log in right after resetting; signed-in members can use it too. **The development mailbox** shows the emails with working links and keeps the last 50. |
| `production.test.js` | 5 | With `NODE_ENV=production` the app refuses to start without `SESSION_SECRET`, sends the session cookie only over HTTPS and has no development mailbox (it logs that reset emails are not sent, without the address); forwarded headers are ignored by default; with `TRUST_PROXY=1` a sign-in through an HTTPS proxy keeps a `Secure` cookie, the response carries `Strict-Transport-Security`, and failed logins are counted per visitor, not for the whole proxy. |
| `redesign.test.js` | 15 | Library board updates in the background (JSON answers and 400/401/404/409 errors); safe return paths; catalogue platform filter and sorting; "best match" only with a taste profile; game page insights; private members kept out of featured lists and the activity sidebar; the trailer loads only on click; level and achievements on the player page; list ideas; fonts, styles and scripts served without a CDN. |
| `restart.test.js` | 1 | A member stays signed in when the server process is stopped and started again. |
| `reviews.test.js` | 9 | Reviews need a login; 1–5 whole stars and 3–800 characters; one review per member and game; the member average replaces the catalogue score; the most helpful reviews come first; the author can delete a review. |
| `security-activity.test.js` ★ | 7 | Sign-up, sign-ins and wrong passwords are recorded with the browser and never the address; the account page shows the newest events; nothing is recorded for addresses without an account; only the newest 30 events per member are kept; five wrong passwords pause sign-ins and alert the member once, with a link from the inbox to the security activity; a password change is recorded, emailed and cancels a waiting reset link. |
| `security.test.js` | 13 | Security headers on every page; cookie flags; cross-site posts blocked (HTML and JSON); HTTP 429 after five wrong passwords, also when the attacker fakes `X-Forwarded-For`, without locking other accounts; safe redirects; emoji names; 413 for huge bodies; no stack traces; HTML is escaped. |
| `seed.test.js` | 5 | The demo data is created once, includes a moderator with reports waiting, earlier decisions and security activity, `--remove` deletes only demo data even when real members interacted with it, and `--reset` recreates it. |
| `upgrade.test.js` ★ | 6 | A database created by 2.3 opens in 2.4: every notification is kept exactly as it was, the new kinds without an actor are accepted, every member gets the member role, the 2.4 tables and indexes exist, SQLite's integrity and foreign key checks pass, the table is rebuilt only once, and the old members can log in and see their inbox. |
| `reviews-hub.test.js` (3.8) | 14 | Review details through the real form (saved, pre-filled, refused when tampered, cleared); the reviews hub with sort, stars and hidden spoilers; the top reviewers board without private profiles; verification that the removed assistant endpoints return 404. |
| `versus-tiers.test.js` (3.8) | 15 | Versus: the picker, typed names redirected to addresses, rounds and verdict, the same game twice, unknown names, the link on game pages. Tier lists: login, the unranked pool, moves by menu and by typed name, refused tiers and games, saving a dragged board, public and private pages, the data export. The Speculation-Rules header and file, the live ticker, and the moving backdrop on a game page without Steam artwork. |

### Smoke test (`scripts/smoke-test.js`)

187 checks in one run through the site, in chapters: the guest pages, styles and assets, sign-up and login, reviews, the profile, the library, the 2.3 features (a reply, the notification inbox, a ranked list, the account page, a refused password change and the data export, which now includes the security activity), and for 2.4 the health check, a report by a second member that the moderation queue keeps from members without the role, a moderator who keeps the review (the log records it and the reporter is told), and a reset email whose link reaches the development mailbox; at the end the review is deleted and the member logs out. The moderator's part and the mailbox are checked only on the server the script starts itself: it makes the reporter a moderator directly in that server's database, and a server given with `TEST_BASE_URL` may run in production, which has no mailbox.

### Coverage

`npm run coverage` measures `app.js`, `lib/`, `routes/` and `database/`:

| Version | Lines | Branches | Functions |
| --- | --- | --- | --- |
| 2.3 | 96.8% | 86.1% | 97.9% |
| 2.4 | 97.4% | 88.8% | 98.5% |
| 3.0 | 97.1% | 88.6% | 98.5% |

Most uncovered lines are the `catch` blocks that pass unexpected database errors to the error handler.

## Test design

The suites above were not only written feature by feature: two classic test design techniques decided which cases to write, and two kinds of checks keep the code's structure as documented.

### Boundary value analysis

Every limit in the acceptance criteria of [REQUIREMENTS.md](REQUIREMENTS.md#4-functional-requirements) is tried just below, at and just above each edge, through the real forms (`test/integration/boundaries.test.js`). Lengths count characters as SQLite does (an emoji is one), so the edges are also tried with emoji; passwords count bytes, so they are also tried with Arabic letters, which take two bytes each.

| Input | Rule | Values tried: ✓ accepted, ✗ refused |
| --- | --- | --- |
| Sign-up name | 2 to 60 characters | 1 ✗ · 2 ✓ · 60 ✓ · 61 ✗ · one letter between spaces ✗ · 60 emoji ✓ |
| Email address | at most 254 characters (RFC 5321), at sign-up and on the reset form | 254 ✓ · 255 ✗ |
| Password | 8 or more characters with a letter and a number, at most 72 bytes | 7 ✗ · 8 ✓ · 72 bytes ✓ · 73 bytes ✗ · 72 bytes as 37 characters with Arabic letters ✓ · 73 bytes as 38 characters ✗ |
| Review stars | a whole number from 1 to 5 | 0 ✗ · 1 ✓ · 5 ✓ · 6 ✗ · 4.5 ✗ · nothing ✗ · "3 stars" ✗ |
| Review text | 3 to 800 characters | 2 ✗ · 3 ✓ · 800 ✓ · 801 ✗ · two letters between spaces ✗ · three letters with line breaks between them ✓ · 800 emoji ✓ |
| Reply | 1 to 300 characters | only spaces ✗ · 1 ✓ · 300 ✓ · 301 ✗ |
| Report note | optional, at most 200 characters | none ✓ · 200 ✓ · 201 ✗ |
| List | title 3 to 60 characters, description at most 280 | title 2 ✗ · 3 ✓ · 60 ✓ · 61 ✗ · 61 emoji ✗; description 280 ✓ · 281 ✗ |
| Profile | name 2 to 60, bio up to 280, Steam up to 64, PlayStation and Xbox up to 32 characters | each at its edge ✓ and one above ✗ · a 32-character Xbox gamertag with emoji ✓ |

The analysis found four defects that the feature tests had missed. All four are fixed in 2.4, and the cases above keep them fixed:

| # | Input | What happened in 2.3 | Cause | Fix |
| --- | --- | --- | --- | --- |
| 1 | A rating of `4.5` or `3 stars` | Saved as 4 or 3 stars | `Number.parseInt` reads the leading digits and ignores the rest | Only `1` to `5` exactly (`routes/games.js`) |
| 2 | A list title of 61 emoji | Cut to 60 emoji and saved, instead of refused | `cleanText` cut the text to 120 UTF-16 units before the 60-character check, and an emoji takes two units | Text is cut by whole characters (`firstCharacters` in `lib/text.js`), so the check sees all 61 |
| 3 | A 32-character Xbox gamertag with emoji | Refused, although the database allows it | The Steam, PlayStation and Xbox checks counted UTF-16 units, while the database's CHECK counts characters | `characterLength` (`routes/profile.js`) |
| 4 | An email address of 255 or more characters, sent without the form | Accepted at sign-up | Only the form's `maxlength` stopped it, and a request does not have to come from the form | `isEmailAddress` in `lib/auth.js`, shared by sign-up and the reset form |

The forms should tell the browser the same limits, so a member hears about a limit before sending. "The limits the forms give the browser" reads `minlength` and `maxlength` from 17 fields on six pages and compares them with the edges above. It found that both name fields had no `minlength` and the sign-up password fields no `maxlength`; they have them now.

Finally, every guest and member form receives three kinds of malformed requests (no body, a JSON body, and every field twice) and must answer each without a server error.

### Basis path testing

`passwordErrors` in `lib/auth.js` is the password rule for sign-up, the account page and the reset form, so it was also tested from its code (white-box testing).

```js
function passwordErrors(password, confirmPassword) {
  const errors = [];
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {   // D1, D2, D3
    errors.push(PASSWORD_RULE);
  } else if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {            // D4
    errors.push(`Password must be ${PASSWORD_MAX_BYTES} bytes or fewer (…).`);
  }
  if (password !== confirmPassword) {                                                // D5
    errors.push('Passwords do not match.');
  }
  return errors;
}
```

Each condition of the `||` is a decision of its own, because JavaScript stops at the first true one. The control flow graph:

```mermaid
flowchart TD
  start([passwordErrors]) --> d1{D1: shorter than 8?}
  d1 -- yes --> rule[Add the rule message]
  d1 -- no --> d2{D2: no letter?}
  d2 -- yes --> rule
  d2 -- no --> d3{D3: no number?}
  d3 -- yes --> rule
  d3 -- no --> d4{D4: more than 72 bytes?}
  d4 -- yes --> long[Add the length message]
  d4 -- no --> d5
  rule --> d5{D5: confirmation differs?}
  long --> d5
  d5 -- yes --> match[Add: Passwords do not match.]
  d5 -- no --> done([Return the messages])
  match --> done
```

The graph has 10 nodes and 14 edges, so its cyclomatic complexity is V(G) = E − N + 2 = 14 − 10 + 2 = 6, the same as the number of decisions plus one. Six linearly independent paths therefore cover it. Each path below changes one decision of P1, which makes them independent, and together they take every branch:

| Path | Decision that changes | Password | Confirmation | Expected messages |
| --- | --- | --- | --- | --- |
| P1 | none | `Checkpoint1` | `Checkpoint1` | none |
| P2 | D1: shorter than 8 | `Ab1` | `Ab1` | the rule |
| P3 | D2: no letter | `12345678` | `12345678` | the rule |
| P4 | D3: no number | `abcdefgh` | `abcdefgh` | the rule |
| P5 | D4: more than 72 bytes | `A1` and 71 × `x` (73 bytes) | the same | the length message |
| P6 | D5: the confirmation differs | `Checkpoint1` | `Checkpoint2` | "Passwords do not match." |

`test/unit/account.test.js` runs them as "passwordErrors: the six basis paths". The boundary values above then test the edges of D1 and D4 (7 and 8 characters, 72 and 73 bytes) through the forms.

### Architecture conformance

[ARCHITECTURE.md](ARCHITECTURE.md#layers) says which layer may use which. `test/unit/architecture.test.js` reads every `require()` in `database/`, `lib/` and `routes/` and fails when a model uses a service or a controller, a service uses a controller, a controller uses another controller, any module loads `app.js`, or the requires form a cycle. It also compares the module tables in ARCHITECTURE.md with the files on disk, and the claim "never touches the database" with what each service really loads, directly or through another service. `test/unit/consistency.test.js` does the same for values: every notification type, report reason, security event and moderation decision that the database allows must have its words in `lib/`, and every icon a page uses must exist in the sprite.

### Cyclomatic complexity

`eslint.config.js` sets `complexity: ['error', 15]`, so `npm run lint`, and continuous integration with it, refuse any function with more than 15 independent paths. Structured Testing (NIST Special Publication 500-235) recommends a limit of 10 and reports that limits up to 15 have been used successfully; 15 keeps a route handler and its checks in one piece. Measured with ESLint over every function in the project, scripts, tests and one-line callbacks included; `npx eslint . --rule '{"complexity":["warn",0]}' -f json` reports the complexity of each one. 2.3 was measured the same way on its own code:

| | 2.3 | 2.4 |
| --- | --- | --- |
| Functions | 1,147 | 1,650 |
| Mean / median complexity | 2.10 / 1 | 1.95 / 1 |
| Highest | 29 | 15 |
| 1 to 5 / 6 to 10 / 11 to 15 / above 15 | 1,062 / 70 / 10 / 5 | 1,542 / 93 / 15 / 0 |

In the application code alone (`app.js`, `routes/`, `lib/`, `database/` and `public/js/`), the mean went from 2.79 to 2.68. Five functions were above 15 in 2.3, and the 2.4 checks pushed the smoke test's `run` past it as well. All six were split into named steps; the last column is the highest complexity left in the code they were split into:

| Function | 2.3 | Before the split | Split into | Afterwards |
| --- | --- | --- | --- | --- |
| The browser script, one function (`public/js/main.js`) | 29 | 29 | One setup function per feature, which returns at once when its part of the page is missing | 12 |
| `seed` (`scripts/seed-demo.js`) | 20 | 27, with the 2.4 demo data | `seedContext` and six steps such as `addMember` and `addModeration` | 9 |
| `describeActivity` (`lib/activity.js`) | 26 | 26 | A table of sentence functions, one per kind of activity | 6 |
| `scoreGame` (`lib/recommender.js`) | 27 | 25 | `closestKnownGame`, `sharedFeatures` and `explanation` | 12 |
| `run` (`scripts/smoke-test.js`) | 13 | 24, with the 2.4 checks | Chapters such as `checkGuestPages` and `checkVersion24` | 11 |
| `buildWrapped` (`lib/wrapped.js`) | 20 | 20 | `genreBreakdown` and `ratingSummary` | 12 |

A refactoring must not change behaviour, and passing tests alone do not prove that, so each change was checked against a recording of the output before it (characterisation testing): `describeActivity` for 970 feed rows, `scoreGame` and `recommend` for 8,360 results that reach every kind of reason, and `buildWrapped` for 401 players were identical before and after; so were a dump of the whole demo database seeded with a frozen clock and the smoke test's output. The nine browser features were checked in Chromium afterwards (search palette, account menu, shortcut hints, counting numbers, game picker, poster transition, ranked list moves, board filter and profile preview), with no page errors.

## Performance under load

`npm run load-test` (`scripts/load-test.js`) checks NFR-14. It seeds a throwaway database with the demo community, starts Checkpoint the way it runs on a host (`NODE_ENV=production` behind a simulated HTTPS proxy, each member with their own address), signs in 25 members, and lets each of them open pages one after another without pausing for 20 seconds: the dashboard, the catalogue and a search, game pages, For You, the library, activity, members and player pages, lists, notifications, Wrapped, Versus, tier lists and the search API, and sometimes a helpful vote. Sign-ins are timed separately, because bcrypt makes them slow on purpose. The goal is that 95% of requests are answered within 300 ms and none fails; the script exits with code 1 when the goal is missed.

Each version was measured three times, taking turns on the same machine with nothing else running, with the same script (the 2.3 code has every page it opens, so the 2.3 run differs only in the server's port setting); the table shows the run with the median throughput.

| Version | Requests per second | Median | 95th percentile | 99th percentile | Failed |
| --- | --- | --- | --- | --- | --- |
| 2.3 | 196 | 122 ms | 185 ms | 229 ms | 0 |
| 2.4 | 335 | 73 ms | 109 ms | 129 ms | 0 |

Both versions meet the goal on this machine, and 2.4 answers 71% more requests per second than 2.3 with a 95th percentile 41% lower.

3.8 was measured with the same script on the 2-CPU build container (a slower machine than the one above, so compare only within this paragraph), with 1020 games in the catalogue and Versus and tier lists in the mix: 4,565 requests in 20 seconds, 228 requests per second, median 105 ms, 95th percentile 167 ms, 99th percentile 215 ms, none failed. On the same container, the 60-game catalogue of 3.5 measured 275 requests per second with a 95th percentile of 129 ms. The other runs were close to these: 2.4 answered 328 to 336 requests per second (95th percentile 109 to 111 ms), 2.3 answered 188 to 199 (172 to 186 ms). Sign-ins took a median of 85 to 87 ms each in both versions, because bcrypt is meant to be slow.

### Profiling

While building 2.4, the server was profiled during the load test: `NODE_OPTIONS=--cpu-prof` makes Node.js write a CPU profile of every process, and the server's profile was summed up per file and per function. Three places stood out where the server repeated work it did not need to, and they got the four changes listed in [ARCHITECTURE.md](ARCHITECTURE.md#operations); bcrypt stood out too, and stays slow on purpose. The table compares profiles of 2.3 and 2.4 taken in the same way, one run each; it gives the server's CPU time per request, and in brackets the share of all the time its CPU was busy. (Profiling slows a server down a little, so these two runs are not in the table above.)

| What the profile showed | 2.3 | 2.4 | Change in 2.4 |
| --- | --- | --- | --- |
| `touch` in `database/session-store.js`: a database write for every page a member opens | 0.92 ms (15.4%) | 0.22 ms (6.3%) | The session's expiry is written at most once a minute; the statement still runs, but it rarely writes. With `synchronous = NORMAL` (WAL mode), the remaining commits no longer wait for the disk. |
| `lib/recommender.js`: the vectors rebuilt for every page with match badges | 1.10 ms (18.5%) | 0.30 ms (8.4%) | The vectors are reused while the catalogue is unchanged, and the dashboard scores the games once instead of twice. |
| `formatDate` in `lib/text.js`: a new `Intl.DateTimeFormat` for every date on a page | 0.32 ms (5.3%) | 0.02 ms (0.5%) | One formatter per set of options; asset versions are kept in the same way. |
| bcrypt, for the 25 sign-ins | 2.0 s in all (9.0%) | 2.0 s in all (9.2%) | Unchanged on purpose: checking a password must be slow. |
| All the server's work | 6.0 ms per request | 3.6 ms per request | |

Together the changes explain the difference in the table above: no other change in 2.4 makes pages faster, and the new features add a little work (for example, a game page also looks up what the viewer has reported). Rendering the EJS templates now takes the largest share (21% in 2.4), but the same time per request as in 2.3 (0.8 ms), so it is the next place to look if Checkpoint ever needs to be faster. Each change has its own test: the session store writes a new expiry only once it is more than a minute ahead, the reused vectors give the same scores and are rebuilt when a game changes, and `matchPercent` gives the same numbers as `scoreGame`.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request, on Ubuntu with the Node.js version in `.nvmrc`:

1. `npm ci` (the exact versions in `package-lock.json`)
2. `npm audit --omit=dev --audit-level=high` (no known high-severity vulnerabilities in the run-time dependencies)
3. `npm run check` and `npm run lint` (including the complexity limit)
4. `npm run coverage`
5. `npm test` again with the machine clock in America/Los_Angeles and in Pacific/Kiritimati
6. `npm run test:smoke`

The load test is not part of continuous integration, because shared CI machines run at different speeds; it is run before a release on one machine, as above.

## Quality audits

Run before the release on Linux with Chromium 141, against `npm run seed:demo` data. For comparison, the same tools were run on versions 2.2 and 2.3 (their code unchanged, on the same machine, with their own demo data).

| Tool | Version | What it checks |
| --- | --- | --- |
| W3C Nu HTML Checker (`vnu.jar`) | 26.10.12 | The HTML of every page against the HTML standard. |
| axe-core | 4.14.0 | Accessibility rules for WCAG 2.2 A and AA plus best practices, in a real browser. |
| html-validate | 11.16.2 | Stricter style rules for HTML (recommended preset). |
| Lighthouse | 13.5.0 | Performance, accessibility, best practices and SEO on a simulated phone (slow 4G, 4× slower CPU). |
| Playwright | 1.56.1 | Screenshots and layout checks at six widths. |

### Pages

43 pages: 16 as a guest (home, login, sign-up, catalogue, a game, members, a member, lists, a list, activity, a missing page, *Forgot your password?*, "Check your email", the new password form, a link that no longer works and the development mailbox), 23 as a member (dashboard, library, For You, Wrapped, profile, edit profile, the catalogue with and without filters, three games, members, a member, Compare tastes, lists, someone else's list, your own list, new list, edit list, activity, the Following feed, notifications and account) and 4 as a moderator (the moderation queue, the moderation log, the moderator's notifications, and the account page with security activity). Version 2.2 had 31 of them and 2.3 had 33.

### W3C HTML validator

| Version | Pages | Errors | Warnings |
| --- | --- | --- | --- |
| 2.2 | 31 | 487 | 18 |
| 2.3 | 33 | **0** | **0** |
| 2.4 | 43 | **0** | **0** |

What 2.2 got wrong: 170 `<time>` elements whose text was not a machine-readable date (now every one has a `datetime` attribute), 145 icons inside `<time>` elements, 99 `aria-label` attributes on plain `<span>` and `<div>` elements, 62 invalid ARIA attributes on the search box, 7 skipped heading levels and 4 elements that a definition list does not allow; the 18 warnings were articles and sections without a heading.

### Accessibility (axe-core)

Every page at 1440 px and at 390 px wide (62 runs for 2.2, 66 for 2.3, 86 for 2.4):

| Version | Violations | Elements | Rules broken |
| --- | --- | --- | --- |
| 2.2 | 60 (46 serious, 14 moderate) | 83 | visible label not part of the accessible name (34), heading order (14), ARIA attribute not allowed on the element (10), definition list structure (2) |
| 2.3 | **0** | 0 | none |
| 2.4 | **0** | 0 | none |

html-validate reports the same two notes as in 2.3, both on purpose: the search box is an ARIA combobox (`<input role="combobox">`), which the rule would rather see as a `<select>`, and the favourite genres are a group of checkboxes that share the name `favoriteGenres`, which is how HTML sends a list of values. The new pages added no notes.

### Lighthouse (mobile)

Eleven guest pages, each measured three times per version; the table shows the median of the three runs. Accessibility, best practices and SEO are 100 on all eleven pages in every 2.4 run.

LCP (Largest Contentful Paint) is the time until the largest image or block of text is drawn; weight is everything the page downloads, in KiB (1,024 bytes).

| Page | Performance 2.2 | Performance 2.3 | Performance 2.4 | LCP 2.3 | LCP 2.4 | Weight 2.3 | Weight 2.4 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home | 72 | 94 | **93** | 3.0 s | 3.2 s | 501 | 512 |
| Log in | 73 | 99 | **99** | 2.2 s | 2.2 s | 422 | 424 |
| Sign up | 73 | 99 | **99** | 2.2 s | 2.2 s | 422 | 424 |
| Catalogue | 73 | 94 | **94** | 3.0 s | 3.0 s | 529 | 530 |
| Game (Elden Ring) | 89 | 99 | **99** | 2.1 s | 2.1 s | 178 | 180 |
| Members | 76 | 98 | **98** | 2.3 s | 2.3 s | 348 | 350 |
| A member | 75 | 96 | **96** | 2.8 s | 2.7 s | 355 | 357 |
| Lists | 73 | 98 | **97** | 2.3 s | 2.5 s | 465 | 413 |
| A list | 74 | 98 | **98** | 2.4 s | 2.4 s | 229 | 231 |
| Activity | 78 | 99 | **98** | 2.2 s | 2.3 s | 275 | 303 |
| *Forgot your password?* | – | – | **99** | – | 2.2 s | – | 424 |

The gains of 2.3 came from WebP cover thumbnails with `srcset` (phones get the 240 px version), gzip, long-lived caching of versioned files, `fetchpriority="high"` on the largest image and decorative covers that load after the text; 2.4 keeps them on the new pages. In 2.4 every page downloads 1.6 KiB more CSS, the styles of the report menu, the moderation pages and the reset pages. The home, lists and activity pages also show other covers, because the 2.4 demo data has more members and posts: the activity page now shows 11 covers instead of 10 (177 KiB of images instead of 150) and the lists page 18 instead of 20 (288 KiB instead of 342). The three runs of a page differ by up to two points (Home 92, 93 and 94; Lists 97, 97 and 99), so the pages that are one point lower than in 2.3 are within the spread of the measurement.

### Screenshots and layout

Playwright opened all 43 pages at 390, 768, 1024, 1280, 1440 and 1920 px (258 full-page screenshots) and checked each one for horizontal scrolling, elements sticking out of the page, clipped text, broken images and browser console errors. Result: none found. The only console messages were Chromium's notes that the missing page and the page for a link that no longer works answer with status 404, which both do on purpose.

## Documentation checks

`test/unit/docs.test.js` runs with the other tests and fails when the documentation drifts from the code:

- every relative link in `README.md`, `CHANGELOG.md` and `docs/` leads to a file that exists, and every `#anchor` to a heading that exists;
- every file and folder named in the documentation exists, and every `npm run` script it mentions is in `package.json`;
- every setting the code reads from the environment is explained in the README or here;
- the version in `package.json` is the newest entry in the changelog;
- the traceability matrix lists every functional requirement exactly once, and every test suite it names exists in the test file it points to.

`test/unit/architecture.test.js` adds the module tables and the layer diagram of ARCHITECTURE.md to these checks.

The 26 Mermaid diagrams (three in the README, 20 in DESIGN.md, and one each in ARCHITECTURE.md, REQUIREMENTS.md and this file) were rendered with Mermaid 11.17.2 and 12.2.0 in Chromium before the release: all of them parse and draw without errors.

## Manual checks

Automated HTTP tests cannot judge how pages feel. Before a presentation, check:

1. **Keyboard:** Tab through the header, open the search palette with ⌘K, Ctrl+K or /, move with ↑ ↓, open with Enter, close with Esc; open the account menu; move a library card and a list entry without a mouse; open a *Report* menu and choose a reason.
2. **Screen reader:** after moving a game in a ranked list, VoiceOver or NVDA announces "… is now number 2 of 5".
3. **Reduced motion:** with "Reduce motion" turned on in the system settings, the poster wall and page transitions stand still.
4. **Console:** the browser console shows no errors and no Content Security Policy violations.
5. **Trailers:** a trailer plays on a game page after pressing play (needs the internet).
6. **Sessions:** stop and start the server; the browser is still signed in.
7. **Password reset:** ask for a link, open it from `/dev/mailbox`, choose a new password, and check that another browser was signed out.
8. **Demo data:** with `npm run seed:demo -- --reset`, log in as `lina@demo.checkpoint.local` (password `Checkpoint2026`) and follow [DEMO.md](DEMO.md); `maha@demo.checkpoint.local` is the moderator.
