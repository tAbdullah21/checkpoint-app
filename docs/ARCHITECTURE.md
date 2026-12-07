# Version 3.10 update

Personal recommendations now use Python through a local JSON bridge. See [Python matching](PYTHON-MATCHING.md). The Ask AI feature has been removed.

# Checkpoint architecture

Checkpoint is a server-rendered web application that follows the **Model–View–Controller** pattern, with a service layer for logic that is not tied to HTTP. This document explains the parts in prose; [DESIGN.md](DESIGN.md) has the UML diagrams (domain model, ER diagrams, sequence, state and activity diagrams, deployment) and the design decisions with their alternatives.

## Layers

```mermaid
flowchart TB
  B[Browser<br/>HTML · 4 CSS files · main.js]
  MW[Middleware in app.js<br/>headers · gzip · health check · forms · static files · session · same-origin check]
  C[Controllers · routes/<br/>17 routers]
  S[Services · lib/<br/>31 modules, 27 without database access]
  M[Models · database/<br/>11 modules, the only code with SQL]
  V[Views · views/<br/>EJS templates and partials]
  DB[(SQLite<br/>data/checkpoint.db)]

  B -- request --> MW --> C
  C --> S
  C --> M
  S --> M
  M --> DB
  C --> V
  V -- HTML --> B
  C -- JSON --> B
```

| Layer | Responsibility | Rule |
| --- | --- | --- |
| **Model** (`database/`) | Tables, migrations, seed data and every SQL statement (prepared once, reused). | Only models talk to SQLite. |
| **Controller** (`routes/`) | Reads the request, validates input, calls models and services, chooses a view, a redirect or JSON. | No SQL and no HTML here. |
| **View** (`views/`) | EJS templates that turn data into HTML; `<%= %>` escapes everything. | No database access. |
| **Service** (`lib/`) | Logic that is useful on its own: the recommender, levels and achievements, the radar chart, sentences for the feed, notifications, reports and security activity, outgoing email, sign-in and security helpers. | Twenty-four of the twenty-eight modules never touch the database, so they are unit tested with plain objects. |

The rules in the last column are checked, not only described. `test/unit/architecture.test.js` reads every `require()` in `database/`, `lib/` and `routes/` and fails when a model uses a service or a controller, a service uses a controller, a controller uses another controller, any module loads `app.js`, or the requires form a cycle. It also fails when a service marked "No" in the table below reaches the database, even through another service, when a module table misses a file or lists one that is gone, and when the counts in the diagram above are wrong.

## The request pipeline

Every request passes the middleware in `app.js` in this order:

| # | Step | What it does |
| --- | --- | --- |
| 1 | `securityHeaders` | Content Security Policy, `X-Frame-Options`, `nosniff`, referrer and permissions policies, and `Strict-Transport-Security` on HTTPS connections. |
| 2 | `compression` | gzip for HTML, CSS, JavaScript and JSON. |
| 3 | `GET /health` | The health check for uptime monitors and load balancers ([Operations](#operations)). It answers before the session step, so calling it never creates a session. |
| 4 | Defaults | Safe values for the templates (no member, no notice), so even the error page can render if a later step fails, and the `?next=` value for "Log in" links. |
| 5 | Form parser | `application/x-www-form-urlencoded` bodies up to 20 KB; a repeated field keeps its first value except `favoriteGenres`. |
| 6 | Static files | `public/`: stylesheets, the script and fonts are cached for a year (their URLs carry a version), images for a day. A missing cover is replaced by a generated poster. |
| 7 | Session | `express-session` with the SQLite store, a rolling expiry and `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production). |
| 8 | Member | Signs out a deleted account, picks up a name changed on another device, reads the administrator role from the database (never from the session, so taking the role away works at once), moves the one-time notice into the page, counts unread notifications for the bell and waiting reports for moderators, and marks member pages `Cache-Control: no-store`. |
| 9 | `verifySameOrigin` | Rejects a POST that another website sent (`Sec-Fetch-Site`, `Origin`). |
| 10 | Routers | `home`, `auth`, `password-reset`, `games`, `library`, `profile`, `community`, `moderation`, `discover`, `notifications`, `account`, `api`, and `dev` (the development mailbox) only when `NODE_ENV` is not `production`. |
| 11 | 404 and errors | Unknown pages get the 404 page; client errors keep their status (400, 403, 413); anything else is a 500 that never shows internal details. Paths under `/api/` answer in JSON. |

### Example: opening For You

1. Steps 1–9 run (step 3 only answers `/health`); the session identifies the player and the GET passes the same-origin check.
2. `routes/discover.js` checks the login with `requireLogin` and calls `recommendationsFor(userId)`.
3. `lib/recommendations.js` loads the catalogue, library, ratings and profile from the models, then invokes `python/matching.py` through the local JSON adapter for personal rankings, scores and taste traits.
4. The controller renders `views/for-you.ejs` with the picks, match rings, reasons and taste DNA.

### Example: replying to a review

1. The form posts `body` to `/reviews/42/comments`; step 9 confirms it came from Checkpoint.
2. `requireLogin` sends a guest to the login page; a member continues.
3. `routes/community.js` finds the review (404 if it is gone), checks 1–300 characters, and saves the reply.
4. `notify()` stores one notification for the review's author, unless the author replied to themselves.
5. The answer is a redirect to `/games/<slug>#comment-<id>` with the notice "Your reply was posted." (Post/Redirect/Get), so reloading never posts twice.

### Example: resetting a forgotten password

1. Under the login form the guest follows *Forgot your password?* and posts their address to `/forgot-password`.
2. `routes/password-reset.js` checks the address (`isEmailAddress`, at most 254 characters) and the limits (three requests per address and twenty per visitor in 15 minutes). Only when an account uses the address, `createResetToken()` makes 32 random bytes, `createPasswordReset()` stores their SHA-256 hash with a 30-minute expiry and deletes the member's older links, and `sendMail()` sends a link that starts with `PUBLIC_URL`. Either way the answer is the same redirect to "Check your email", so the form cannot tell anyone who is a member.
3. The link opens `/reset-password/<token>`. The page shows only when the token's hash matches a link that has not expired, and it is sent with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, so neither the browser's cache nor another site's logs keep the token.
4. The new password follows the sign-up rules. Then one statement uses the link up (`DELETE … RETURNING`), so a second request with the same link fails; the password hash is replaced, every session of the member is deleted, the reset is recorded in the security activity, a "your password was changed" email goes out, and the browser starts a new session on the login form with the address filled in.

[DESIGN.md](DESIGN.md#4-sequence-diagrams) draws the reply and the password reset, and three other flows, as sequence diagrams.

## Modules

### Models (`database/`)

| File | Tables | Notes |
| --- | --- | --- |
| `database.js` | `users`, `games`, `user_library`, `reviews` | Opens the database (WAL mode with `synchronous = NORMAL`, foreign keys on), runs migrations, seeds the 60 hand-picked games and loads the extended catalogue (`catalog.js`), and offers `transaction()`, `checkDatabase()` for the health check and `closeDatabase()`. |
| `catalog.js` | `games` (extra columns `steam_appid`, `trailer_path`, `cover_code`, `media`) | Reads `database/catalog/steam-games.jsonl` (1016 of Steam's most-reviewed games, one JSON object per line, with the exact addresses of each cover, wide artwork, screenshots and trailer, and the first release year checked against Wikidata) and adds the games the database does not have yet; refreshes the title, release year and media of the ones it has; links the 60 hand-picked games to their Steam pages (`curated-appids.json`) without changing their own title, text, genre, rating or cover. `CATALOG_EXTENDED=0` turns it off. |
| `review-details.js` | `review_details` | The optional extras of a review (scores for gameplay, story, visuals, audio and value; hours played; platform; spoiler warning), one row per review, deleted with it; the per-aspect averages of a game and of the whole site; the reviews hub page (sort, star filter, spoilers hidden) and the top reviewers board (private profiles stay off it). |
| `tiers.js` | `tier_entries` | Tier lists: one row per member and game with its tier (S to D) and place in the tier, at most 100 games; placing, removing, saving a dragged board in one transaction, and the library games not ranked yet. |
| `preferences.js` | Private dismissed games, setup progress and preference updates. |
| `community.js` | `follows`, `review_likes`, `review_comments`, `game_lists`, `game_list_items`, `activities` | Feed de-duplication, list ordering (`moveGameInList` renumbers the list in one transaction), "Who's playing". |
| `notifications.js` | `notifications` | `notify` (upsert on the key), `notifyFromCheckpoint` for messages without an actor, `withdrawNotification`, counts and the inbox. Rebuilds a 2.3 table once, so it accepts the new kinds. |
| `moderation.js` | `reports`, `moderation_log` | Member roles, reports that point at exactly one review or reply, the moderation queue, and `removeContent` and `keepContent`, which decide on every open report about a post in one transaction. |
| `security.js` | `security_events`, `password_resets` | The newest 30 security events per member; reset links stored as SHA-256 hashes, only the newest one valid, used up in one statement. |
| `account.js` | none of its own | Password hash, export rows (security activity, reports and the moderation of the member's posts included), account counts and deletion. |
| `session-store.js` | `sessions` | `SqliteSessionStore` for express-session (a visit renews the expiry at most once a minute), plus the member's device list, "sign out the others" and `destroyAllSessions` after a password reset. |

### Controllers (`routes/`)

| File | Pages and actions |
| --- | --- |
| `home.js` | Landing page for guests, dashboard for members. |
| `auth.js` | Sign up, log in (with "Keep me signed in"), log out; records the security events and alerts the member when sign-ins are paused. |
| `password-reset.js` | "Forgot your password?": asking for a link, the "Check your email" page, and choosing a new password. |
| `account.js` | Account & security: devices, recent security activity, password change, data export, deletion. |
| `games.js` | Catalogue, game pages, reviews. |
| `library.js` | Library board and its form endpoints (redirect or JSON). |
| `profile.js` | Your profile and the profile editor. |
| `community.js` | Members, follows, Compare tastes, helpful votes, replies, lists, activity. |
| `moderation.js` | Reports on reviews and replies; the moderation queue and log for moderators. |
| `notifications.js` | The notification inbox. |
| `onboarding.js` | Optional initial genre/platform setup and familiar-game ratings, with skip and revisit. |
| `discover.js` | For You and Wrapped. |
| `api.js` | The read-only JSON API ([API.md](API.md)). |
| `reviews.js` | The reviews hub at `/reviews`: every review with sort, star filter and "hide spoilers", and the top reviewers with badges. |
| `versus.js` | Versus at `/versus`: resolves two games (addresses or typed names, then redirects to the clean address), compares them and shows the picker with famous match-ups. |
| `tiers.js` | Tier lists: the member's board at `/tiers` (menu forms or JSON from drag and drop) and a member's public list at `/tiers/:id`. |
| `dev.js` | The development mailbox at `/dev/mailbox`: mounted only outside production, and answers only requests from this computer. |

### Services (`lib/`)

| File | What it does | Database? |
| --- | --- | --- |
| `recommender.js` | Game vectors, taste profiles, scores, explanations, similar games, profile comparison, taste DNA. | No |
| `python-matching.js` | Runs Python matching through a bounded local JSON process; returns popular picks on failure. | No |
| `recommendations.js` | Loads a player's library, ratings and preferences and feeds them to the recommender; chooses the games for the picker. | Yes |
| `compare.js` | Compare tastes: merges two taste DNAs (`mergeDna`) and compares two libraries (`compareLibraries`). | `compareTastes` only |
| `player-stats.js` | One call that collects a player's library, counts, reviews, lists and progression. | Yes |
| `member-page.js` | Everything the player page needs; `/profile` and `/members/:id` share one template. | Yes |
| `achievements.js` | XP rules, levels (`40 × (level − 1)²` XP) and the eight achievements. | No |
| `radar.js` | SVG geometry for the taste DNA radar and the two-player radar. | No |
| `wrapped.js` | Wrapped statistics and the player type. | No |
| `activity.js` | Feed sentences, day labels and `groupByDay`. | No |
| `notifications.js` | Notification sentences, links and icons (moderators' decisions and security alerts included), grouped by day. | No |
| `moderation.js` | The report reasons, the check of a report form, and the items of the moderation queue and log. | No |
| `security-activity.js` | The "Recent security activity" list: what happened, in which browser, when, and which events are warnings. | No |
| `smtp.js` | Validated SMTP transport and TLS settings. | No |
| `mailer.js` | Outgoing email: the reset and "password changed" messages, links that start with `PUBLIC_URL`, and the development mailbox. A deployment replaces `deliver()` with a mail service. | No |
| `auth.js` | `requireLogin`, `requireAdmin`, `signIn`, `wantsJson`, email and password rules, `hashPassword` and `passwordMatches`. | No |
| `security.js` | Security headers and CSP, the same-origin check, the login and reset limiters, and reset tokens. | No |
| `devices.js` | A readable browser name ("Chrome on Windows") for the device list. | No |
| `account-export.js` | Shapes the "Download my data" file (`checkpoint-account-export/3`). | No |
| `assets.js` | Versioned asset URLs and WebP cover thumbnails with `srcset`. | No |
| `text.js` | Character counts, text cleaning, dates in the display time zone, relative times. | No |
| `members.js` | Gaming accounts, favourite genres and safe "return to" paths. | No |
| `view-helpers.js` | Icons from the SVG sprite, avatar colours, stars, plurals and status labels. | No |
| `trailers.js` | Official trailer IDs. | No |
| `steam-media.js` | Where Steam keeps a game's cover, artwork, screenshots and trailer: turns the catalogue's asset paths into addresses (only Steam's own paths are accepted), reads the `media` column, no network access. | No |
| `review-insights.js` | Checks the review details form, shapes details for cards and the form, the per-aspect breakdown, members against Steam players on one scale, and reviewer badges. | No |
| `showcase.js` | The featured reel: picks today's games with wide artwork and a trailer from the pool the database gives it, the same for everyone on the same day. | No |
| `cover-cache.js` | A read-through cache for game covers: fetches a missing cover from Steam once, saves it in `data/covers` with a note of its address, refreshes it in the background when the catalogue points to new art, and stops trying for a while when Steam cannot be reached (`COVER_FETCH=0` turns fetching off). | No |
| `versus.js` | Versus: the rounds (measured numbers only, a margin for draws, no guessing when data is missing), bar lengths, the verdict, shared tags, the two-shape aspect radar, and the game a typed name most likely means. | No |
| `speculation.js` | Instant page changes: the Speculation Rules file (prefetch on hover, only pages that change nothing) and the header that announces it. | No |
| `placeholder-cover.js` | A generated poster when a cover file is missing. | No |

## Sessions and sign-in

- **Store.** Sessions are rows in the `sessions` table (`database/session-store.js`), so restarting the server keeps everyone signed in. The row keeps the member's ID in its own column, which lets the account page list the member's browsers and end the other ones, and lets the database delete every session of a deleted account.
- **Lifetime.** The cookie lasts one day, or 30 days with "Keep me signed in". `rolling: true` renews it on every response, so the time counts from the last visit, not from the login. The row in the database is renewed at most once a minute (`TOUCH_AFTER`), so a busy member does not cause a write on every page.
- **Sign-in.** `signIn()` (`lib/auth.js`) regenerates the session ID (no session fixation), stores the member, the browser and the time, and sets the lifetime. It is used by sign-up, login and the password change.
- **Clean-up.** An expired row is deleted when it is next read, and a clean-up runs at most once an hour when a session is saved.
- **Rate limits.** The login limiter counts failures per address and email; the account page counts wrong passwords per member. Both lock for 15 minutes after five failures and answer 429 with `Retry-After`. Reset links can be asked for three times per address and twenty times per visitor in 15 minutes. A successful reset unlocks the login form for that address.
- **Security activity.** Sign-ups, sign-ins, wrong passwords, lockouts, password changes and resets, and signing out the other browsers are written to `security_events` with the browser and the time, never the IP address. Only the newest 30 events per member are kept, so guessing passwords cannot fill the table, and the account page shows the newest eight, with the ones a member should recognise marked. When five wrong passwords pause sign-ins, the member gets one notification from Checkpoint (OWASP A09). Wrong passwords for addresses without an account are not recorded anywhere.
- **Password reset.** See [the example above](#example-resetting-a-forgotten-password). Changing the password on the account page also cancels a reset link that is still waiting.
- **On a server.** With `NODE_ENV=production` the cookie is `Secure`, so browsers send it over HTTPS only, and every HTTPS response carries `Strict-Transport-Security`. Behind a reverse proxy that provides HTTPS, `TRUST_PROXY=1` lets Express take the protocol and the visitor's address from the proxy's `X-Forwarded-Proto` and `X-Forwarded-For` headers; without it the cookie would never be set and every visitor would share the proxy's address. The setting is off by default, because without a proxy anyone could send those headers to dodge the login limiter (`test/integration/production.test.js` and `test/integration/security.test.js` check both cases).

## Notifications

A notification is written when the action happens (follow, helpful vote, reply), not computed when the inbox opens, so the bell's count is one indexed query on every page.

- Each row belongs to the member who receives it and has a **key** that names the action: `follow:<member>`, `like:<review>:<member>` or `comment:<reply>`. `UNIQUE (user_id, key)` with an upsert keeps one row per action.
- Undoing the action deletes the row: unfollowing and removing a vote call `withdrawNotification`, and deleting a reply or a review removes it through the foreign key.
- `notify()` ignores actions on your own content, and a CHECK constraint (`user_id <> actor_id`) repeats that rule in the database.
- Opening `/notifications` marks everything read; the items that were new keep their "New" tag until the next visit.
- **Messages from Checkpoint** have no actor (`actor_id` is `NULL`): a moderator removed your post (`content_removed`), a moderator decided on your report (`report_resolved`), and sign-ins were paused after wrong passwords (`security`). They carry the game and a short `detail` such as `reply:spam`, so the sentence can say which rule was broken. Moderators stay anonymous.
- **Upgrading.** In 2.3 the table allowed only the first three kinds and always needed an actor. SQLite cannot change a CHECK constraint in place, so `upgradeNotificationsTable()` rebuilds the table once, the way the SQLite documentation describes: a new table, every row copied, the old one dropped, all in one transaction, followed by a foreign key check. `test/integration/upgrade.test.js` opens a real 2.3-shaped database and checks that every notification survives unchanged.

## Reports and moderation

- **Roles.** `users.role` is `member` or `admin`. Only `npm run admin -- grant <email>` (`scripts/admin.js`) hands out the role, so no web page can, and `requireAdmin` reads it from the database on every request.
- **Reporting.** Under every review and reply by someone else, a *Report* menu (a `<details>` element, so it works without JavaScript) asks which rule the post breaks (stored as `spam`, `abuse`, `spoilers` or `off_topic`, shown as *Spam or advertising*, *Harassment or hate*, *Unmarked spoilers* and *Not about the game*) and takes an optional note of up to 200 characters. A member can report a post once: a report points at either a review or a reply, so two partial unique indexes enforce that, one per kind.
- **The queue** (`/moderation`) shows one card per reported post, the most reported first, with how many reporters chose each rule, their notes, and whether the post was kept before. The account menu shows moderators how many posts are waiting.
- **Decisions.** *Remove* needs the rule the post breaks; it deletes the post, closes its reports, tells the author which rule it broke and tells every reporter. *Keep* closes the reports and tells only the reporters. Both write a row to `moderation_log` with a copy of the text, the reason and the number of reports. A moderator never decides on their own posts, and when two moderators press a button for the same post, the second one is told that the decision was already taken.
- **Privacy.** Authors never learn who reported them, and members never learn which moderator decided. When an author deletes their account, the log keeps the decision but forgets the text.

## Operations

- **Health check.** `GET /health` answers `200` with `{"status": "ok", "version": "2.4.0", "uptimeSeconds": 42, "database": "ok"}` while the database answers a query, and `503` with `"unavailable"` when it does not, so a load balancer can stop sending visitors. It is never cached and never creates a session.
- **Stopping.** On `SIGTERM` (sent by Docker and most hosting platforms) or `SIGINT` (Ctrl+C), the server stops accepting connections, lets the requests that are already running finish, and then closes the database, so SQLite folds its write-ahead log back into the database file. If requests are still running after 10 seconds, the process stops anyway. `test/integration/operations.test.js` starts a real server process, sends a request that is still uploading, and checks that it is answered after the signal.
- **Many members at once.** `npm run load-test` checks NFR-14: it seeds a throwaway database with the demo community, starts Checkpoint as on a server (`NODE_ENV=production` behind a simulated HTTPS proxy), signs in 25 members and lets each of them open pages one after another for 20 seconds. The goal is that 95% of requests are answered within 300 ms and none fails; the script exits with code 1 when it is missed. Profiling the server under that load (`--cpu-prof`) showed where the time went, and four changes let 2.4 answer 71% more requests per second than 2.3 on the same machine. [TESTING.md](TESTING.md#performance-under-load) has the numbers.

| Change | What the profile showed |
| --- | --- |
| The session row is renewed at most once a minute instead of on every response. | `touch` in `database/session-store.js` took 15.4% of the server's busy CPU time in 2.3: every page wrote to the database. |
| `PRAGMA synchronous = NORMAL` with the write-ahead log. | Every write waited for the disk. In WAL mode, `NORMAL` still never corrupts the database; only a power loss or an operating system crash can undo the last commits. |
| The recommender reuses the game vectors while the catalogue is unchanged, and the dashboard scores the games once. | `lib/recommender.js` took 18.5%: the game vectors were rebuilt for every page with match badges. |
| Date formats and asset versions are created once and reused. | `formatDate` in `lib/text.js` took 5.3%: a new `Intl.DateTimeFormat` for every date on a page. |

## Images, caching and speed

- **Thumbnails.** `scripts/make-thumbnails.py` writes two WebP versions of each cover (400 px and 240 px wide) and a `manifest.json`. `coverAttributes()` in `lib/assets.js` turns them into `src`, `srcset` and `sizes`, so the browser picks the smallest file that is sharp enough; blurred backdrops and small covers use the 240 px file directly. A thumbnail is ignored when its cover file has changed since it was made, and without thumbnails the pages fall back to the original images.
- **Versioned URLs.** `assetUrl('/css/pages.css')` adds `?v=` and a hash of the file's size and modification time, so stylesheets, the script and fonts can be cached for a year and still update at once.
- **Compression** with gzip, and `fetchpriority="high"` on the largest image of the home and game pages.
- **Text first.** The decorative covers beside the login and sign-up forms load with `loading="lazy"` and `fetchpriority="low"`, so the stylesheets and fonts arrive first and the form and quote paint sooner (Lighthouse performance on those pages rose from 90 and 91 to 99).

## Dates and time zone

The database stores UTC (`CURRENT_TIMESTAMP`). Every date on the site is shown in one display time zone, `DISPLAY_TIME_ZONE` (default `Asia/Riyadh`), through `lib/text.js`: `formatDate`, `relativeTime` ("5 h ago", "yesterday") and the feed's "Today" and "Yesterday" groups all count calendar days in that zone, so they always agree. Templates also print machine-readable `<time datetime="…">` values in ISO 8601.

## Front end and design system

There is no front-end framework and no CDN. Every page is rendered on the server and works without JavaScript; `public/js/main.js` only makes it faster and nicer (progressive enhancement).

**CSS** is split into four files that load in this order:

| File | Contents |
| --- | --- |
| `base.css` | Local fonts (Inter for text, Space Grotesk for headings), design tokens, reset, typography and motion. |
| `layout.css` | Page shell, header, notification bell, account menu, toasts, footer, the mobile tab bar and the search palette. |
| `components.css` | Buttons, forms, badges, avatars, stars, match rings, progress bars, panels, stat tiles, game cards, rails, the radar, feeds and dialogs. |
| `pages.css` | One section per page: dashboard, catalogue, game page with replies, For You, library board, profiles, members, lists, activity, notifications, account, Wrapped, compare. |

**Design tokens** (CSS custom properties on `:root`): background `#05070c` with three surface levels, text in three strengths, brand colours mint `#3ef0b1`, cyan `#22d3ee` and violet `#8b5cf6`, one colour per library status, radii, shadows and three gradients (brand, AI, warm). Components only use tokens, so a colour changes in one place.

**Icons** are one inline SVG sprite (`views/partials/icon-sprite.ejs`); `icon(name)` checks the name against a fixed list, so a template cannot inject markup through it.

**Layout rules used everywhere**

- Breakpoints: 1100px (tablet), 1020px (side columns move under the main column), 700px (phone; the header links become a bottom tab bar).
- Side columns on tablets use CSS columns (masonry) instead of grid rows, so a short card never stretches next to a tall one.
- Library board columns hug their cards; while a card is dragged they all stretch, so each column is a tall drop target. The board is 4 columns on desktop, 2 × 2 on tablets and a swipeable row on phones.
- Ranked lists turn into compact rows (rank, cover, details) on phones.

**main.js features** (one small setup function per feature, which returns at once when its part of the page is missing): search palette (⌘K, Ctrl+K or `/`, using `/api/search`; the hint shows the right key for the device), library board drag and drop that saves without a reload, moving games in a ranked list, the "Pick my next game" reel, one-click status buttons, quick add on covers, toasts, rails, numbers that count up, the poster-to-hero transition, the lazy YouTube trailer, password show/hide and the profile editor's live preview. Forms sent in the background use the same endpoints as the plain forms, ask for JSON (`Accept: application/json`) and still pass the same-origin check.

**Accessibility:** a skip link, visible focus rings, labels on every control whose accessible name contains the visible text, `aria-pressed` on toggles, `aria-current` in the navigation, native `<progress>` and `<meter>` elements, text alternatives for the radar and star ratings, live announcements when a list is reordered, and `prefers-reduced-motion` turns animations off. The results of the automated checks are in [TESTING.md](TESTING.md#quality-audits).

## The recommender

`python/matching.py` computes the personal recommendations. The existing `lib/recommender.js` utilities continue to support social and game-to-game similarities. The matching approach is:

- **Features per game:** genre (weight 2.0), words in the genre (1.2), gameplay tags (1.0), description keywords weighted with TF-IDF, platforms (0.15) and release era (0.3). Each vector is normalised to length 1.
- **Taste profile:** the sum of the vectors of games the player knows, weighted by status (completed 1.0, playing 0.8, played 0.7, want to play 0.35), favourites (+0.6) and ratings (`(stars − 3) / 2 × 1.2`), plus favourite genres (0.8) and the preferred platform (0.5). Negative features are removed and the profile is normalised.
- **Score:** `0.82 × cosine(profile, game) + 0.18 × rating / 5`; shown as `round(100 × (1 − (1 − score)²))` percent.
- **Explanation:** the known game with the highest similarity × weight (if its similarity is at least 0.4), else the favourite genre, else the two strongest shared traits.
- **Similar games** compare two game vectors; **players like you** compare two taste profiles.
- **Compare tastes** (`/members/:id/compare`) puts two profiles side by side: the taste match, both taste DNAs on one radar with a shared scale, the games both players track, how often their star ratings agree (at most one star apart), and the games each player loved (4–5★, a favourite, or completed without a rating) that the other does not track yet.

Why content-based filtering? It works with a small catalogue and few users (collaborative filtering needs many ratings), every result can be explained, and it needs no training step. The trade-off is that it only recommends games that look like what the player already likes.

## Data model

The ER diagrams are in [DESIGN.md](DESIGN.md#2-database-er-diagrams). Design choices:

- **STRICT tables and CHECK constraints** repeat the most important validation rules in the database, so bad data cannot be saved even if a route forgets a check.
- **Cascading foreign keys:** deleting a member removes their library, reviews (with the votes and replies under them), replies, votes, follows, lists, activity, notifications and sessions in one statement.
- **Indexes on every cascading child key** that points at a member, review, reply or list, so those deletes never scan whole tables, plus indexes in the order each page sorts.
- **Transactions** where several rows must change together (renumbering a list, a moderation decision, a password reset).
- **Partial indexes** where a rule applies to some rows only: one report per member and review, one per member and reply.
- **Rebuilding a table** when a CHECK constraint has to change, as SQLite cannot alter one in place (notifications in 2.4), inside a transaction with a foreign key check afterwards.
- **Additive migrations:** new columns and tables are created on start-up, so databases from earlier versions keep working.
- **Feed de-duplication:** repeating the same action within ten minutes updates the last activity instead of adding a new one.

## Security model

| Threat | Protection |
| --- | --- |
| Cross-site scripting | EJS escaping; a Content Security Policy without `unsafe-inline` scripts (one inline script is allowed by its SHA-256 hash, checked by a unit test). |
| Cross-site request forgery | `verifySameOrigin` rejects POSTs whose `Sec-Fetch-Site` is cross-site or whose `Origin` host differs; `SameSite=Lax` cookies. |
| Password guessing | bcrypt (cost 10); five failures per address and email lock that pair for 15 minutes; the account page limits wrong passwords per member. A faked `X-Forwarded-For` header does not change the address unless `TRUST_PROXY=1`. |
| Account enumeration | The same message for a wrong email and a wrong password, and the same time: an unknown email is checked against a dummy bcrypt hash. "Forgot your password?" answers the same for every address. |
| Session theft and fixation | `HttpOnly` cookies; a new session ID at sign-up, login and password change; a password change or account deletion ends every other session; sessions expire after a day without a visit (30 with "Keep me signed in"). |
| Cached private pages | Member pages are sent with `Cache-Control: no-store`. |
| Stolen or guessed reset links | 256-bit random tokens, stored only as SHA-256 hashes; one use, 30 minutes, and only the newest link works; reset pages are never cached and send no `Referer`; links start with `PUBLIC_URL`, never with the request's `Host` header, which an attacker could set to their own site. |
| Misused moderation | The role is granted only from the command line and read from the database on every request; moderators cannot decide on their own posts; every decision is logged with a copy of the text. |
| Open redirects | `safeLocalPath` only accepts local paths for "return to" and `next` values. |
| SQL injection | Every query is a prepared statement with parameters. |
| Clickjacking | `X-Frame-Options: DENY` and `frame-ancestors 'none'`. |
| Privacy | Emails are never rendered; private profiles are hidden from the directory, feed, lists and "Who's playing", their reviews and replies are anonymous, and nobody can compare tastes with them. The data export never contains the password hash. |

### OWASP Top 10 (2025)

| Risk | How Checkpoint handles it |
| --- | --- |
| A01 Broken Access Control | `requireLogin` on every member route and `requireAdmin` on the moderation pages, with the role read from the database on every request; lists, reviews and replies can only be changed by their owner (and a reply also by the review's author, or a moderator), checked on the server; private members are filtered in the queries; the development mailbox does not exist in production. |
| A02 Security Misconfiguration | Security headers on every response, `x-powered-by` off, no stack traces in responses, the app refuses to start in production without `SESSION_SECRET`, and proxy headers are ignored unless `TRUST_PROXY=1`. |
| A03 Software Supply Chain Failures | Six run-time and three development dependencies, pinned in `package-lock.json` and installed with `npm ci`; `npm audit` finds no known vulnerabilities, and continuous integration repeats the check for the run-time ones; no CDN at run time. |
| A04 Cryptographic Failures | Passwords are bcrypt hashes and never leave the server (not even in the data export); reset tokens come from the operating system's secure random generator and only their SHA-256 hashes are stored; cookies are `Secure` in production, and HTTPS responses carry `Strict-Transport-Security`. |
| A05 Injection | Prepared statements for all SQL; EJS escapes all output; the CSP blocks injected scripts. |
| A06 Insecure Design | Requirements with acceptance criteria, rate limits on every password check, and database constraints that repeat the validation rules. |
| A07 Authentication Failures | Password rules (8+ characters with a letter and a number, at most 72 bytes), rate limits, timing-safe login, session regeneration and rolling expiry, and a password reset that follows the OWASP Forgot Password Cheat Sheet. |
| A08 Software or Data Integrity Failures | Same-origin check on every form post; transactions and foreign keys keep related rows consistent. |
| A09 Security Logging and Alerting Failures | Every sign-in, wrong password, lockout, password change and reset is recorded for the member, who sees them on the account page; a lockout sends the member an alert; moderation decisions are logged; server errors are logged without personal data. Alerts for the site's operator are future work. |
| A10 Mishandling of Exceptional Conditions | One error handler: client errors keep their status, everything else is a 500 with a friendly page or JSON and no internal details; database errors roll transactions back. |

## Known limitations

- The login and reset limiters are kept in memory, per server process; several processes would each count separately.
- Emails are written but not delivered: in development they appear in the mailbox at `/dev/mailbox`, and with `NODE_ENV=production` the server logs that an email was not sent. Connecting a mail service means replacing `deliver()` in `lib/mailer.js`.
- Reviews and replies can be reported; lists and profile texts cannot yet.
- The 60 hand-picked games are curated in `database/database.js`. The extended catalogue (1016 of Steam's most-reviewed games) is a JSON Lines file, `database/catalog/steam-games.jsonl`, made from Steam's public store and refreshed with `npm run catalog:sync`. Covers are downloaded once and cached in `data/covers`; wide artwork, screenshots and trailers stream from Steam's content network, so they need an internet connection, and without one the pages show the cover instead.
- Trailers (YouTube) need an internet connection; everything else, fonts included, is served locally.
