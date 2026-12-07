> Historical milestone document. For version 1.0, use the README and docs/SRS-TRACEABILITY.md. Demo data is not included in the GitHub package; the private package preserves real users.

> Current release: 3.9.0. Automated tests validate behavior, not human recommendation usefulness. NFR-16 is
> pending human feedback. Older audit figures below are historical measurements, not new release certification.
> Private profile URLs now show a generic identity without a name or join date to other viewers.

# Checkpoint requirements

This document lists who Checkpoint is for, what it must do (functional requirements) and how well it must do it (non-functional requirements), and traces every requirement to the code that implements it and the tests that prove it.

| | |
| --- | --- |
| Product | Checkpoint, a social video game diary |
| Version | 2.4.0, 16 October 2026 |
| Course | CSC 305 Software Engineering |
| Related documents | [DESIGN.md](DESIGN.md) (UML models), [ARCHITECTURE.md](ARCHITECTURE.md), [API.md](API.md), [TESTING.md](TESTING.md), [CHANGELOG.md](../CHANGELOG.md) |

## 1. Purpose and scope

Players keep track of the games they play, rate and review them, and find their next game. Checkpoint gives them one place to do that: a library board, star ratings and reviews, explainable recommendations, and a small community (profiles, follows, lists, replies and notifications) that its members and moderators keep friendly.

**In scope:** accounts and account security (including password reset by email and the member's security activity), profiles and privacy, a catalogue of 1020 games (60 curated entries merged with the imported Steam catalogue), the library, reviews and replies, recommendations, community features, notifications, reports and moderation, a health check for monitoring, and a read-only JSON API.

**Out of scope:** buying or launching games, direct messages, delivering email through a mail service (Checkpoint writes the emails; connecting a service is a deployment step), reporting lists and profiles, automatic catalogue updates from an external game API, and verification of Steam, PlayStation or Xbox accounts. These are listed as future work in the [README](../PROJECT-GUIDE.md#limitations-and-future-work).

### Definitions

| Term | Meaning |
| --- | --- |
| Member | A visitor with an account who is logged in. |
| Guest | A visitor who is not logged in. |
| Library | The games a member tracks, each with a status: Want to Play, Playing, Played or Completed. |
| Taste profile | A weighted summary of the games a member saved, rated and favourited, used for recommendations (see [How the recommendations work](../PROJECT-GUIDE.md#how-the-recommendations-work)). |
| Match | How well a game, or another member, fits a member's taste profile, as a percentage. |
| Private profile | A member who chose to hide their profile; others never see their name or activity. |
| Moderator | A member with the administrator role (`users.role` is `admin`), granted only from the command line with `npm run admin`. |
| Report | A member's statement that a review or a reply breaks a community rule: spam or advertising, harassment or hate, unmarked spoilers, or not about the game. |
| Security event | Something that happened to a member's sign-in: an account created, a sign-in, a wrong password, a lockout, a password change or reset, a reset requested, or other browsers signed out. |

## 2. Users

| Actor | Who | Main goals |
| --- | --- | --- |
| Guest | Anyone visiting the site. | Browse and search games, read reviews, lists and public profiles, sign up. |
| Member | A registered player. Can do everything a guest can. | Track games, rate and review, get picks, follow players, build lists, manage the account. |
| Review author | A member whose review receives replies. | Read replies and remove unwanted ones from their own thread. |
| Private member | A member with a private profile. | Use every feature without appearing to other members. |
| Moderator | A member with the administrator role. Can do everything a member can. | Keep the community friendly: decide on reported reviews and replies, and see what other moderators decided. |

## 3. Use cases

The diagram is drawn as a flowchart because Mermaid has no use-case diagram type: circles are actors, rounded boxes are use cases, and the dotted arrows mean "a member is also a guest" and "a moderator is also a member".

```mermaid
flowchart LR
  Guest((Guest))
  Member((Member))
  Moderator((Moderator))
  Member -.->|is a| Guest
  Moderator -.->|is a| Member

  subgraph Checkpoint
    UC01([UC-01 Browse and search games])
    UC02([UC-02 View a game])
    UC03([UC-03 Sign up])
    UC04([UC-04 Log in and out])
    UC05([UC-05 Track games on the board])
    UC06([UC-06 Rate and review a game])
    UC07([UC-07 Reply to a review])
    UC08([UC-08 Mark a review helpful])
    UC09([UC-09 Get picks and pick the next game])
    UC10([UC-10 Compare tastes])
    UC11([UC-11 Follow players and read the feed])
    UC12([UC-12 Read notifications])
    UC13([UC-13 Create and rank a list])
    UC14([UC-14 Edit profile and privacy])
    UC15([UC-15 Secure the account])
    UC16([UC-16 Download data or delete the account])
    UC17([UC-17 Reset a forgotten password])
    UC18([UC-18 Report a review or reply])
    UC19([UC-19 Decide on reported posts])
    UC20([UC-20 Check recent security activity])
  end

  Guest --- UC01 & UC02 & UC03 & UC04 & UC17
  Member --- UC05 & UC06 & UC07 & UC08 & UC09 & UC10
  Member --- UC11 & UC12 & UC13 & UC14 & UC15 & UC16
  Member --- UC18 & UC20
  Moderator --- UC19
```

| ID | Use case | Actor | Requirements |
| --- | --- | --- | --- |
| UC-01 | Browse and search games | Guest | FR-10, FR-25, FR-26 |
| UC-02 | View a game | Guest | FR-11 |
| UC-03 | Sign up | Guest | FR-01 |
| UC-04 | Log in and out | Guest, Member | FR-02, FR-03 |
| UC-05 | Track games on the board | Member | FR-12 |
| UC-06 | Rate and review a game | Member | FR-13 |
| UC-07 | Reply to a review | Member | FR-15, FR-18 |
| UC-08 | Mark a review helpful | Member | FR-14, FR-18 |
| UC-09 | Get picks and pick the next game | Member | FR-21, FR-23, FR-25 |
| UC-10 | Compare tastes | Member | FR-22 |
| UC-11 | Follow players and read the feed | Member | FR-16, FR-17, FR-18 |
| UC-12 | Read notifications | Member | FR-18 |
| UC-13 | Create and rank a list | Member | FR-19, FR-20 |
| UC-14 | Edit profile and privacy | Member | FR-08, FR-09, FR-24 |
| UC-15 | Secure the account | Member | FR-04, FR-05 |
| UC-16 | Download data or delete the account | Member | FR-06, FR-07 |
| UC-17 | Reset a forgotten password | Guest | FR-27 |
| UC-18 | Report a review or reply | Member | FR-28 |
| UC-19 | Decide on reported posts | Moderator | FR-29, FR-18 |
| UC-20 | Check recent security activity | Member | FR-30, FR-18 |

### Use case descriptions

Eight use cases that carry the most rules are described in full. Sequence and activity diagrams for them are in [DESIGN.md](DESIGN.md).

#### UC-03 Sign up

| | |
| --- | --- |
| Actor | Guest |
| Precondition | The visitor is not logged in. |
| Main flow | 1. The guest opens *Sign up* (from any page, which is remembered as the return address). 2. They enter a name, email, password and the password again. 3. The system checks the rules (FR-01), stores the account with a bcrypt hash, starts a new session and shows "Welcome to Checkpoint". 4. The guest lands on the page they came from, or on the dashboard with three first steps. |
| Alternative flows | 3a. A rule is broken: the form is shown again with every problem listed, the name and email kept, and the password fields empty (HTTP 422). 3b. The email already has an account (in any capitals): "An account with this email already exists." |
| Postcondition | The member is logged in; their session lasts a day. |

#### UC-05 Track games on the board

| | |
| --- | --- |
| Actor | Member |
| Precondition | The member is logged in. |
| Main flow | 1. The member saves a game from a cover (+), the game page or the board's rail. 2. The game appears in the *Want to Play* column. 3. The member drags the card to another column, or uses the card's ⋯ menu. 4. The system saves the new status in the background, updates the column counters and records the change in the activity feed. |
| Alternative flows | 3a. Without JavaScript, the ⋯ menu is a normal form and the page reloads with a notice. 3b. The member marks a fifth favourite: the change is refused (HTTP 409) with "You can choose up to four favorite games." |
| Postcondition | The status and favourite flag are stored and change the member's picks (FR-21). |

#### UC-07 Reply to a review

| | |
| --- | --- |
| Actor | Member (the reply author); Review author |
| Precondition | The member is logged in and the review exists. |
| Main flow | 1. Under a review, the member opens *Reply* and writes 1 to 300 characters. 2. The system saves the reply, sends the review author a notification quoting it (unless the member replied to their own review) and returns to the reply on the game page. |
| Alternative flows | 1a. A guest can read replies but gets no reply form; a reply posted without an account leads to the login page. 2a. Empty or too long: "A reply must be between 1 and 300 characters." 3. Later, the reply author or the review author deletes the reply; its notification disappears with it. Anyone else gets HTTP 403. |
| Postcondition | The reply is shown under the review; replies by the review author are tagged *Reviewer*. |

#### UC-13 Create and rank a list

| | |
| --- | --- |
| Actor | Member |
| Precondition | The member is logged in. |
| Main flow | 1. The member creates a list (title 3 to 60 characters, optional description up to 280), from the lists page or from a game page. 2. They add games; each game can be in a list once. 3. New games go to the end. 4. The owner moves a game up or down with the arrow buttons; the ranks are renumbered and a screen reader hears "Elden Ring is now number 2 of 5." |
| Alternative flows | 4a. Without JavaScript, the arrows are forms; the page reloads at the moved game. 4b. Moving the first game up or the last game down is refused (HTTP 409); the arrows at the ends are disabled. 4c. A change sent by anyone but the owner is answered with HTTP 404 and changes nothing. |
| Postcondition | Everyone sees the games in the owner's order. |

#### UC-15 Secure the account

| | |
| --- | --- |
| Actor | Member |
| Precondition | The member is logged in. |
| Main flow | 1. The member opens *Account & security*. 2. They see every browser where they are signed in (for example "Chrome on Windows"), when it signed in and when it was last active, with the current one marked. 3. They sign out every other browser with one button, or change the password with the current password, a new one and a confirmation. 4. After a password change every other browser is signed out and this browser gets a new session ID. |
| Alternative flows | 3a. Wrong current password: HTTP 422. After five wrong passwords in 15 minutes: HTTP 429 with `Retry-After`. 3b. The new password breaks the rules or equals the current one: the problems are listed. |
| Postcondition | Only this browser is signed in, and only the new password works. |

#### UC-16 Download data or delete the account

| | |
| --- | --- |
| Actor | Member |
| Precondition | The member is logged in. |
| Main flow (download) | 1. The member presses *Download my data*. 2. The browser saves `checkpoint-data-YYYY-MM-DD.json` with their account, library, reviews, replies, votes, lists, follows and activity. |
| Main flow (delete) | 1. In the danger zone the member types their password and ticks the confirmation box. 2. The browser asks once more. 3. The system deletes the member and everything they created, signs the account out on every device and shows "Your account and everything in it were deleted." on the home page. |
| Alternative flows | 1a. Box not ticked or wrong password: nothing is deleted and the reason is shown. |
| Postcondition | No row in any table refers to the deleted member; their password no longer works. |

#### UC-17 Reset a forgotten password

| | |
| --- | --- |
| Actor | Guest (a member who cannot log in) |
| Precondition | The guest has an account and can read the email sent to its address. |
| Main flow | 1. Under the login form the guest follows *Forgot your password?* and enters their email address. 2. The system shows "Check your email" and sends a link that works once, for 30 minutes. 3. The guest opens the link and types a new password twice. 4. The system saves the new password, signs the account out on every device, records the reset in the security activity and emails the member that the password was changed. 5. The login form opens with the address filled in. |
| Alternative flows | 2a. No account uses the address: the same "Check your email" page, and no email is sent. 2b. More than three requests for the address, or twenty from the visitor, in 15 minutes: HTTP 429 with `Retry-After`. 3a. The link expired, was used, was replaced by a newer one or was mistyped: "This link no longer works", with a button to ask for a new one (HTTP 404). 3b. The new password breaks FR-01's rules: the problems are listed, and the link keeps working. |
| Postcondition | Only the new password works, no session of the member is left, and the link cannot be used again. |

#### UC-19 Decide on reported posts

| | |
| --- | --- |
| Actor | Moderator |
| Precondition | The moderator is logged in, and at least one review or reply has an open report. |
| Main flow | 1. The account menu shows how many posts wait, and the moderator opens *Moderation*. 2. The queue shows one card per post, the most reported first, with the text, its author, the game, how many reporters chose each reason, their notes and how often the post was kept before. 3. The moderator chooses the rule the post breaks and presses *Remove*. 4. The system deletes the post, closes its reports, writes the decision with a copy of the text to the moderation log, tells the author which rule the post broke, and tells every reporter that it was removed. |
| Alternative flows | 1a. A member without the role opens `/moderation`: HTTP 403; a guest is sent to the login page. 3a. The post breaks no rule: *Keep* closes the reports, and only the reporters are told. 3b. *Remove* without a rule: "Choose the rule the post breaks before removing it." 3c. The post is the moderator's own: HTTP 403, because another moderator has to decide. 3d. Another moderator decided first: "Another moderator already decided on these reports.", and nothing happens twice. |
| Postcondition | The post is removed or stays up, its reports are closed, everyone involved was told without naming the moderator, and the decision is in the log. |

## 4. Functional requirements

Priorities use MoSCoW (**M**ust, **S**hould, **C**ould). *Since* is the version that introduced the requirement; 1.x is the original course version. Every requirement is implemented in 2.4; section 6 shows where and which tests prove it.

### Accounts and security

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-01 | The system shall let a guest create an account and sign them in at once. | M | 1.x (auto sign-in 2.3) | Name 2–60 characters (an emoji counts as one); valid email, unique without regard to capitals; password of at least 8 characters with a letter and a number, at most 72 bytes, typed twice. Errors are listed together and the form keeps the name and email. |
| FR-02 | The system shall let a member log in and out, optionally for 30 days, and return them to the page they came from. | M | 1.x (remember me and return 2.3) | Wrong email or password gives the same message. Five failures for one email from one address lock it for 15 minutes (HTTP 429), and the message points to the password reset. "Keep me signed in" sets a 30-day cookie, otherwise one day. Return addresses must be local paths. Logging out deletes the session on the server. |
| FR-03 | The system shall keep members signed in when the server restarts. | S | 2.3 | Sessions are stored in SQLite, not in memory; expired sessions are removed; a deleted account's sessions disappear with it. |
| FR-04 | The system shall show a member where they are signed in and let them sign out the other browsers. | C | 2.3 | Each browser shows its name and system, sign-in date and last activity; the current one is marked; one button signs out all the others. |
| FR-05 | The system shall let a member change their password. | S | 2.3 | Needs the current password; the new one follows FR-01's rules and differs from the old one; all other sessions end; a reset link that is still waiting stops working; the member gets an email about the change; five wrong current passwords in 15 minutes give HTTP 429. |
| FR-06 | The system shall let a member download all their data. | S | 2.3 | A JSON file in a documented format (`checkpoint-account-export/3` since 3.8) with ISO 8601 dates, including the security activity, the reports the member made, the decisions about their posts and the details of their reviews. It never contains the password hash or a reset link, and never names members with a private profile, reporters or moderators. |
| FR-07 | The system shall let a member delete their account and everything in it. | S | 2.3 | Needs the password and a ticked confirmation. Deletes the library, reviews (and the replies under them), replies, votes, follows, lists, activity, notifications, sessions, reports, security activity and reset links; the member is signed out everywhere. The moderation log keeps its decisions but forgets the text of the member's posts. |
| FR-27 | The system shall let a member who forgot their password choose a new one with a link sent to their email address. | S | 2.4 | The request page answers the same for every address. A link works once, for 30 minutes, and only the member's newest link works; only a SHA-256 hash of its token is stored; at most three requests per address and twenty per visitor in 15 minutes (HTTP 429). The new password follows FR-01's rules. A reset ends every session of the member and sends a "password changed" email. Links start with `PUBLIC_URL`, never with the request's `Host` header. |
| FR-30 | The system shall show a member their recent security activity and alert them when sign-ins to their account are paused. | S | 2.4 | Account creation, sign-ins, wrong passwords, lockouts, password changes, reset requests, resets and signing out the other browsers are recorded with the browser and the time, never the IP address; the newest 30 per member are kept, and the account page shows the newest eight with the ones to check marked; five wrong passwords in 15 minutes send one notification. |

### Profiles and privacy

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-08 | The system shall let a member edit their profile with a live preview. | S | 1.x | Name 2–60, bio up to 280 characters; preferred platform from a fixed list; up to five favourite genres from the list; Steam (64), PlayStation and Xbox (32) IDs, each shown or hidden on the profile. Invalid input is explained and nothing is saved. |
| FR-09 | The system shall let a member make their profile private. | M | 2.0 | A private member is left out of the member directory, the feed, lists pages and "Who's playing"; their reviews show "Private member"; they cannot be followed or compared; notifications they cause say "A private member". The member still sees their own page. |

### Catalogue and discovery

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-10 | The system shall let anyone browse, search, filter and sort the catalogue. | M | 1.x (palette 2.1) | Search matches title, genre and gameplay tags; filters for genre and platform; sorting by newest, top rated, A–Z, and best match for members with a taste profile. Suggestions appear while typing, and `⌘K`, `Ctrl+K` or `/` opens a keyboard search palette. |
| FR-11 | The system shall show a page for every game. | M | 1.x | Description, tags that link to a search, platforms, score and rating breakdown, how many players track it, similar games, featured lists, "Who's playing" (the viewer first, then people they follow), reviews, and a trailer that only loads after the visitor presses play. A missing cover is replaced by a drawn poster. |
| FR-25 | The system shall show guests a landing page and members a dashboard. | S | 2.1 | Guests: live community numbers and the poster wall. Members: their #1 pick with its reason, "Continue playing" (Playing games before Want to Play, at most three), numbers and level; new members get three first steps instead. |
| FR-26 | The system shall offer a read-only JSON API. | C | 2.0 | Search, game list, game details, community numbers and the member's own picks (HTTP 401 for guests); errors are JSON; responses are never cached. See [API.md](API.md). |

### Library and reviews

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-12 | The system shall let a member track games on a board with four statuses and up to four favourites. | M | 1.x (board 2.1) | Add, move between Want to Play, Playing, Played and Completed, favourite and remove; dragging saves without a reload; every action also works as a plain form; a change to an unknown status gets HTTP 400 and a fifth favourite HTTP 409. |
| FR-13 | The system shall let a member rate and review a game. | M | 1.x | One review per member and game (posting again updates it); 0.5–5 stars in 0.5 steps; review text optional (empty or 3–800 characters); the author can delete it. Once members rate a game, their average replaces the catalogue score. |
| FR-14 | The system shall let members mark reviews as helpful. | S | 2.0 | Not on your own review; pressing again removes the vote; the most helpful reviews are listed first. |
| FR-15 | The system shall let members reply to reviews. | C | 2.3 | 1–300 characters, one level deep; guests can read replies, writing one needs an account; the review author's replies are tagged *Reviewer*; the reply author or the review author can delete a reply, nobody else. |
| FR-31 | The system shall let a member add details to a review: aspect scores, hours played, platform and a spoiler warning. | C | 3.8 | All optional. Gameplay, story, visuals, audio and value each 0.5–5 in half-star steps or not scored; hours a whole number 0–9999; platform from a fixed list; a review marked as a spoiler is shown behind a warning the reader opens. A malformed value is refused and nothing is saved. The game page shows the average of each aspect and how members' average compares with Steam players' share of positive reviews. |
| FR-32 | The system shall show every review on one page with the top reviewers. | C | 3.8 | Sort by newest, most helpful, highest or lowest rating; filter by stars; hide spoilers; 20 per page. Reviewers are ranked by helpful votes, then by number of reviews, with badges; private profiles stay off the board and their reviews show as "Private member". |

### Community

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-16 | The system shall let members find, view and follow other players. | S | 2.0 | Directory with search; public profiles with level, achievements, favourites, shelf, reviews, lists and activity; follow and unfollow; nobody can follow themselves. |
| FR-17 | The system shall show a community activity feed. | S | 2.0 | Library adds, status changes, reviews, follows and lists, grouped by day ("Today", "Yesterday", then dates in the display time zone); an *Everyone / Following* filter; repeating an action within ten minutes updates the last entry; deleted reviews leave the feed. |
| FR-18 | The system shall notify members about follows, helpful votes, replies, moderators' decisions and security alerts. | S | 2.3 (decisions and alerts 2.4) | A bell with the unread count (shown as "9+" above nine); an inbox grouped by day that marks everything read when opened; no notification for your own actions; repeating an action keeps one notification; undoing it (unfollow, removing a vote, deleting a reply) removes it. Messages from Checkpoint name no moderator. |
| FR-19 | The system shall let members create and share lists of games. | S | 2.0 | Title 3–60 and description up to 280 characters; a game appears once per list; only the owner can edit, add, remove or delete; everyone can browse lists. |
| FR-20 | The system shall let the owner put a list in order. | C | 2.3 | Move a game one place up or down; ranks stay 1…n without gaps, also after a removal; works with and without JavaScript; moves past either end and unknown directions are refused. |

### Reports and moderation

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-28 | The system shall let members report reviews and replies that break a community rule. | S | 2.4 | One of four reasons (spam or advertising, harassment or hate, unmarked spoilers, not about the game) and an optional note of up to 200 characters; one report per member and post; not on your own posts; guests are asked to log in; the author never learns who reported the post. |
| FR-29 | The system shall let moderators remove or keep reported posts and record every decision. | S | 2.4 | Only members with the administrator role, granted with `npm run admin`, open the queue (others get HTTP 403); one card per post, the most reported first; removing needs the rule that was broken; the author of a removed post and every reporter are notified without the moderator's name; a moderator cannot decide on their own posts; a decision taken twice is refused, not repeated; the log keeps every decision with a copy of the text. |

### Recommendations and progression

| ID | Requirement | Priority | Since | Acceptance criteria |
| --- | --- | --- | --- | --- |
| FR-21 | The system shall recommend games the member has not saved, with a match and a reason for each. | M | 2.0 | Works from the first visit (popular games for a new member); one rating changes the picks; 1–2★ ratings push similar games down; every pick says why (for example "Because you rated Elden Ring 5★"). |
| FR-22 | The system shall show how similar two members' tastes are. | S | 2.0 (Compare 2.2) | A taste match on profiles and member cards, "Players like you", and a Compare page: both taste DNAs on one radar, shared games, rating agreement (at most one star apart) and each player's loved games the other has not tried, with one-click Want to Play. |
| FR-23 | The system shall pick the member's next game at random, favouring better matches. | C | 2.1 | On the dashboard and the library page alike, spins over the wishlist when it has two or more games, otherwise over the top picks, so a finished game is never offered; every candidate has a chance; the result links to the game. |
| FR-24 | The system shall reward activity with levels and achievements and sum up each player's story. | C | 2.1 | XP for saving (10), completing (30), reviewing (20), helpful votes received (5), lists (15) and followers (10); level *n* needs 40 × (*n* − 1)² XP; eight achievements with progress; *Wrapped* summarises player type, finished games, top genres, rating habits and the highest-rated game. |
| FR-33 | Natural-language game assistant | Removed | 3.10 | Removed by project scope change; use personal Python matching instead. |
| FR-34 | The system shall compare two games head to head. | C | 3.8 | `/versus` takes two addresses or typed names (a name redirects to the game's address); each round compares one measured number and is a draw within its margin; a round without data for both games is left out; shows the verdict, the rounds won, shared tags, the recommender's similarity and, with three aspects or more, a radar of member aspect scores; the same game twice or an unknown name is explained. |
| FR-35 | The system shall let a member rank games in a tier list. | C | 3.8 | Five tiers (S to D) with an order inside each; library games wait in an unranked pool and any game can be added by name; drag and drop with a mouse, pen or touch, and a menu on each cover that works without JavaScript; at most 100 games; a public page at `/tiers/:id` for public profiles only; included in the account export; can be saved as a picture. |

## 5. Non-functional requirements

Each requirement has a measurable target and the way it was checked for 2.4. The audit details are in [TESTING.md](TESTING.md#quality-audits).

| ID | Quality | Requirement and target | How it is verified | Result in 2.4 |
| --- | --- | --- | --- | --- |
| NFR-01 | Security | Protect accounts and data against the OWASP Top 10 risks that apply to the app: strict Content Security Policy, same-origin check on every form post, bcrypt hashes, rate limits on password checks, a new session ID at every sign-in, safe redirects, prepared SQL statements, escaped output, no cached member pages, a password reset that follows the OWASP Forgot Password Cheat Sheet, and failed sign-ins logged and alerted. | `test/integration/security.test.js`, `test/integration/account.test.js`, `test/integration/production.test.js`, `test/integration/password-reset.test.js`, `test/integration/security-activity.test.js`, `test/unit/security.test.js`; `npm audit`; mapping in [ARCHITECTURE.md](ARCHITECTURE.md#security-model). | All tests pass; `npm audit` finds 0 vulnerabilities. |
| NFR-02 | Privacy | Emails are never shown; private members are never named to others; exports leave out password hashes; reporters and moderators stay anonymous; no IP address is stored. | Privacy tests in the account, community, compare, notifications, moderation and security activity suites (see FR-06, FR-09 and FR-28 to FR-30). | All tests pass. |
| NFR-03 | Accessibility | WCAG 2.2 level AA: no axe-core violations; everything works with a keyboard; motion stops when the system asks for reduced motion. | axe-core on 43 pages at 1440 and 390 px; Lighthouse accessibility. | 0 violations in 86 runs; Lighthouse accessibility 100 on all 11 pages tested. |
| NFR-04 | Standards | Every page is valid HTML. | W3C Nu HTML Checker on 43 pages (guest, member and moderator). | 0 errors and 0 warnings. |
| NFR-05 | Performance | Lighthouse mobile performance of at least 90 on the main pages; static files compressed and cached. | Lighthouse 13 (mobile, simulated slow 4G) on 11 guest pages. | 93–99, the median of three runs per page (94–99 in 2.3, 72–89 in 2.2). |
| NFR-06 | Responsiveness | No horizontal scrolling and no clipped text from 390 to 1920 px wide. | Playwright screenshots of every page at 390, 768, 1024, 1280, 1440 and 1920 px with an overflow check. | No overflow found. |
| NFR-07 | Progressive enhancement | Every feature works without JavaScript; scripts only make it faster. | All integration tests drive the app with plain HTTP requests and forms, without a browser. | The current integration and smoke suites pass; manual JavaScript interaction checks remain a separate acceptance step. |
| NFR-08 | Reliability and data integrity | Database rules repeat the validation rules (STRICT tables, CHECK constraints, foreign keys with cascading deletes); multi-step changes are transactions; sessions survive restarts. | Leftover checks after account and demo deletion; restart test with two server processes; `test/unit/consistency.test.js` compares the values the database allows with the ones the code describes. | No orphaned rows; members stay signed in; every allowed value has a label and every label an allowed value. |
| NFR-09 | Maintainability | MVC layering that is checked, not only described; no lint errors; no function with a cyclomatic complexity above 15; at least 90% line coverage; every change checked by continuous integration. | `test/unit/architecture.test.js`; `npm run lint` (with ESLint's `complexity` rule); `npm run coverage`; `.github/workflows/ci.yml`. | 0 layer violations; 0 lint problems, highest complexity 15 and a mean of 2.68 in the application code; 3.8.1: 97.37% of application lines, 89.32% of branches and 97.69% of functions covered; the evaluation CLI has separate behavioral tests. |
| NFR-10 | Portability | Runs anywhere Node.js 24 runs, with no database server, build step or CDN; works offline except for trailers. | Fresh install from the zip with `npm ci`; `test/integration/redesign.test.js` checks that fonts, styles and scripts are served locally; `test/integration/production.test.js` runs the app behind a simulated HTTPS proxy (`TRUST_PROXY=1`). | Passes on Linux; uses only cross-platform Node APIs. |
| NFR-11 | Usability | Forms explain every problem at once and keep what was typed; actions confirm with a notice; the header shows where the visitor is. | Validation tests in the integration suites; `aria-current` test in `test/integration/navigation.test.js`. | All tests pass. |
| NFR-12 | Correct text and time | Lengths count characters as people see them (an emoji is one); all dates use one display time zone (Asia/Riyadh by default) so "Today" and "yesterday" agree everywhere. | `test/unit/text.test.js`; the whole suite with the machine clock in UTC, Asia/Riyadh, America/Los_Angeles and Pacific/Kiritimati (continuous integration repeats the last two). | All tests pass in all four. |
| NFR-13 | Operability | A monitor can tell whether the site works, and stopping the server loses no request and no data: `GET /health` answers 200 while the database answers and 503 when it does not, without creating a session; on `SIGTERM` or `SIGINT` the server finishes the requests already running, then closes the database. | `test/integration/operations.test.js`, which starts a real server process and stops it in the middle of a request. | All tests pass; the request in progress is answered. |
| NFR-14 | Capacity | With 25 members browsing at the same time, 95% of requests are answered within 300 ms and none fails. | `npm run load-test` (`scripts/load-test.js`): a throwaway copy of the demo data, the server as on a host (`NODE_ENV=production` behind an HTTPS proxy), 20 seconds; three runs, of which the one with the median throughput counts. | p95 109 ms at 335 requests per second, 0 failures (2.3: p95 185 ms at 196 requests per second). |
| NFR-16 | Recommendation usefulness | After at least ten consenting participants rate their frozen top five recommendations, at least 70% of all scores are 4 or 5 out of 5. Report per-participant Precision@5 and the overall ratio. Demo data and displayed match scores are excluded. | [Human evaluation protocol](RECOMMENDATION-EVALUATION.md); npm run evaluation:export and npm run evaluation:report. | Pending human study; not claimed as met. |
| NFR-15 | Upgrade without data loss | The supported migration paths preserve existing account, library and review data; verify integrity and foreign keys after migration. | `test/integration/upgrade.test.js` builds a database with the exact 2.3 schema (`test/fixtures/checkpoint-2.3-schema.sql`) and opens it with 2.4. | Every notification is kept unchanged; SQLite's integrity and foreign key checks pass; the old members can log in. |

## 6. Traceability matrix

Where each functional requirement is implemented and which automated tests check it. Paths are relative to the project root; `scripts/smoke-test.js` is the end-to-end smoke test (191 checks). `test/integration/boundaries.test.js` tests the edges of every limit in the acceptance criteria ([TESTING.md](TESTING.md#boundary-value-analysis)).

| Requirement | Routes | Main code | Tests |
| --- | --- | --- | --- |
| FR-01 Sign up | `GET/POST /register` | `routes/auth.js`, `lib/auth.js` | `test/integration/navigation.test.js` (signing up), `test/unit/account.test.js` (password rules, password hashing), `test/integration/security.test.js` (counts emoji as single characters in names), `test/integration/boundaries.test.js` (sign-up name: 2 to 60 characters) |
| FR-02 Log in and out | `GET/POST /login`, `POST /logout` | `routes/auth.js`, `lib/auth.js`, `lib/security.js` | `test/integration/navigation.test.js` (coming back after logging in, logging out), `test/integration/security.test.js` (brute-force protection), `test/integration/account.test.js` (signed-in devices) |
| FR-03 Persistent sessions | every request | `database/session-store.js` | `test/integration/restart.test.js`, `test/unit/session-store.test.js` |
| FR-04 Signed-in devices | `GET /account`, `POST /account/sessions/sign-out-others` | `routes/account.js`, `lib/devices.js` | `test/integration/account.test.js` (signed-in devices), `test/unit/account.test.js` (describeDevice) |
| FR-05 Change password | `POST /account/password` | `routes/account.js`, `database/account.js` | `test/integration/account.test.js` (changing the password), `test/integration/security-activity.test.js` (password changes) |
| FR-06 Download data | `GET /account/export` | `database/account.js`, `lib/account-export.js` | `test/integration/account.test.js` (downloading your data), `test/unit/account.test.js` (account export) |
| FR-07 Delete account | `POST /account/delete` | `routes/account.js`, `database/account.js` | `test/integration/account.test.js` (deleting the account), `test/integration/moderation.test.js` (the moderation queue) |
| FR-27 Password reset | `GET/POST /forgot-password`, `GET /forgot-password/sent`, `GET/POST /reset-password/:token`, `GET /dev/mailbox` | `routes/password-reset.js`, `database/security.js`, `lib/security.js`, `lib/mailer.js`, `routes/dev.js` | `test/integration/password-reset.test.js` (asking for a reset link, using the link, the development mailbox), `test/unit/mailer.test.js` (publicUrl), `test/unit/security.test.js` |
| FR-30 Security activity and alerts | `GET /account`, `GET /notifications` | `database/security.js`, `lib/security-activity.js`, `routes/auth.js`, `routes/account.js` | `test/integration/security-activity.test.js` (security activity, the lockout alert, password changes), `test/unit/security-activity.test.js` (describeSecurityEvent) |
| FR-08 Edit profile | `GET/POST /profile/edit` | `routes/profile.js`, `views/edit-profile.ejs` | `test/integration/library-profile.test.js` (profile) |
| FR-09 Private profile | all member-facing pages | `lib/member-page.js`, `database/community.js`, `lib/notifications.js` | `test/integration/community.test.js` (private profiles), `test/integration/compare.test.js`, `test/integration/redesign.test.js`, `test/integration/notifications.test.js`, `test/unit/notifications.test.js` |
| FR-10 Browse and search | `GET /games`, `GET /api/search` | `routes/games.js`, `public/js/main.js` | `test/integration/discovery.test.js` (catalogue discovery, JSON API), `test/integration/redesign.test.js` (catalogue filters) |
| FR-11 Game page | `GET /games/:slug`, `GET /images/covers/:file` | `routes/games.js`, `lib/placeholder-cover.js`, `lib/trailers.js` | `test/integration/redesign.test.js` (game page insights), `test/integration/discovery.test.js` (cover images), `test/integration/compare.test.js` (who's playing) |
| FR-12 Library board | `GET /library`, `POST /library/:slug/add`, `/update`, `/remove` | `routes/library.js`, `public/js/main.js` | `test/integration/library-profile.test.js` (library), `test/integration/redesign.test.js` (library board background updates) |
| FR-13 Reviews | `POST /games/:slug/review`, `POST /games/:slug/review/delete` | `routes/games.js`, `database/database.js` | `test/integration/reviews.test.js`, `test/integration/boundaries.test.js` (review: half-star scores from 0.5 to 5, review: 3 to 800 characters), `scripts/smoke-test.js` |
| FR-14 Helpful votes | `POST /reviews/:id/like` | `routes/community.js`, `database/community.js` | `test/integration/community.test.js` (helpful votes on reviews), `test/integration/reviews.test.js` |
| FR-15 Replies | `POST /reviews/:id/comments`, `POST /comments/:id/delete` | `routes/community.js`, `database/community.js` | `test/integration/notifications.test.js` (replies under reviews), `test/integration/boundaries.test.js` (reply: 1 to 300 characters) |
| FR-16 Members and follows | `GET /members`, `GET /members/:id`, `POST /members/:id/follow`, `/unfollow` | `routes/community.js`, `lib/member-page.js` | `test/integration/community.test.js` (member directory and profiles, following) |
| FR-17 Activity feed | `GET /activity` | `routes/community.js`, `lib/activity.js` | `test/integration/community.test.js` (activity feed), `test/unit/progression.test.js` (activity day labels), `test/unit/wrapped-activity.test.js` |
| FR-18 Notifications | `GET /notifications` | `routes/notifications.js`, `database/notifications.js`, `lib/notifications.js` | `test/integration/notifications.test.js` (notifications), `test/unit/notifications.test.js`, `test/integration/upgrade.test.js` (opening a 2.3 database), `test/unit/consistency.test.js` |
| FR-19 Lists | `GET/POST /lists`, `/lists/new`, `/lists/:id`, `/lists/:id/edit`, `/lists/:id/delete`, `/lists/:id/items` | `routes/community.js`, `database/community.js` | `test/integration/community.test.js` (game lists), `test/integration/boundaries.test.js` (list: a title of 3 to 60 characters and a description of at most 280) |
| FR-20 Ranked lists | `POST /lists/:id/items/:slug/move` | `database/community.js` (`moveGameInList`), `public/js/main.js` | `test/integration/community.test.js` (ranked list order) |
| FR-28 Reports | `POST /reviews/:id/report`, `POST /comments/:id/report` | `routes/moderation.js`, `database/moderation.js`, `lib/moderation.js`, `views/partials/report-form.ejs` | `test/integration/moderation.test.js` (reporting a post), `test/unit/moderation.test.js` (parseReport), `test/integration/boundaries.test.js` |
| FR-29 Moderation | `GET /moderation`, `POST /moderation/:kind/:id/remove`, `/keep`, `GET /moderation/log` | `routes/moderation.js`, `database/moderation.js`, `lib/moderation.js`, `scripts/admin.js` | `test/integration/moderation.test.js` (the moderation queue, npm run admin), `test/unit/moderation.test.js` (describeQueueItem, describeLogEntry) |
| FR-31 Review details | `POST /games/:slug/review`, `GET /games/:slug` | `database/review-details.js`, `lib/review-insights.js`, `routes/games.js` | `test/integration/reviews-hub.test.js` (review details), `test/unit/review-insights.test.js` |
| FR-32 Reviews hub | `GET /reviews` | `routes/reviews.js`, `database/review-details.js` | `test/integration/reviews-hub.test.js` (the reviews hub), `test/unit/review-insights.test.js` (reviewer badges) |
| FR-21 Recommendations | `GET /for-you`, `GET /api/me/recommendations` | `lib/recommender.js`, `lib/recommendations.js` | `test/unit/recommender.test.js`, `test/integration/discovery.test.js` (For You recommendations) |
| FR-22 Taste match and Compare | `GET /members/:id/compare` | `lib/compare.js`, `lib/radar.js` | `test/unit/compare.test.js`, `test/integration/compare.test.js` (compare tastes), `test/integration/discovery.test.js` (players like you and taste match) |
| FR-23 Game picker | `GET /`, `GET /library` | `lib/recommendations.js`, `routes/home.js`, `routes/library.js`, `views/partials/picker.ejs`, `public/js/main.js` | `test/integration/home.test.js` (member dashboard) |
| FR-24 Levels, achievements, Wrapped | `GET /profile`, `GET /wrapped` | `lib/achievements.js`, `lib/wrapped.js`, `lib/player-stats.js` | `test/unit/progression.test.js`, `test/unit/wrapped-activity.test.js`, `test/integration/discovery.test.js` (Checkpoint Wrapped), `test/integration/redesign.test.js` (player page) |
| FR-25 Landing page and dashboard | `GET /` | `routes/home.js`, `views/index.ejs` | `test/integration/home.test.js` |
| FR-34 Versus | `GET /versus` | `lib/versus.js`, `routes/versus.js`, `lib/recommendations.js` (similarity, famous match-ups) | `test/unit/versus.test.js`, `test/integration/versus-tiers.test.js` (Versus) |
| FR-35 Tier lists | `GET /tiers`, `GET /tiers/:id`, `POST /tiers/place`, `POST /tiers/order` | `database/tiers.js`, `routes/tiers.js`, `public/js/main.js` | `test/integration/versus-tiers.test.js` (tier lists) |
| FR-26 JSON API | `GET /api/...` | `routes/api.js` | `test/integration/discovery.test.js` (JSON API), `test/integration/security.test.js` (answers API requests that are blocked with JSON) |

## 7. Constraints and assumptions

- **Technology (course constraint):** Node.js 24 or newer, Express 5, EJS templates and SQLite through `node:sqlite`. No front-end framework or build step.
- **Data:** the catalogue is curated in `database/database.js`; catalogue scores for games without member reviews are prototype data, not figures from Steam or another service.
- **Environment:** one server process and one SQLite file. The login and reset limiters keep their counters in memory, so they reset when the server restarts.
- **Email:** there is no mail service. Emails are kept in the development mailbox (`/dev/mailbox`); with `NODE_ENV=production` they are not sent, and the server log says so.
- **Internet:** only trailers (YouTube, privacy-enhanced mode) need a connection.
- **Time:** dates are shown in `DISPLAY_TIME_ZONE` (default Asia/Riyadh) and stored in UTC.
