> Historical milestone document. For version 1.0, use the README and docs/SRS-TRACEABILITY.md. Demo data is not included in the GitHub package; the private package preserves real users.

# Seven-minute demo script

## Before the presentation

```bash
npm run seed:demo -- --reset   # fresh demo community: "1 hour ago" instead of "3 days ago", 9 unread notifications for Lina and 2 reported posts for Maha
npm run dev
```

Open two browser windows:

- **Window A:** log in as `lina@demo.checkpoint.local` with the password `Checkpoint2026` and tick **Keep me signed in**.
- **Window B (private/incognito):** stay logged out; you will create a new account live, reset its password and later log in as the moderator `maha@demo.checkpoint.local` (same password).

Keep a second terminal ready next to the one running `npm run dev`. A wide window (1440 px) shows the dashboard and the board best; everything also works on a phone-sized window.

## Script

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | **Window B**, the guest landing page. Let the numbers count up; point at the poster wall and the Community Pick. | "Checkpoint is a social game diary. Everything here is live data from SQLite: members, reviews and lists." |
| 0:15 | Press **⌘K** (or Ctrl+K, or `/`), type `souls`, move with ↓ and press Enter. | "The search palette uses our own JSON API and works entirely from the keyboard." |
| 0:25 | Press **Sign up** and create an account. The dashboard opens with *Teach Checkpoint your taste*. | "Signing up signs you in at once, and a new member gets three first steps instead of an empty page." |
| 0:40 | Open **For You**, then **Elden Ring**: click *Completed*, give it 5★ with a one-line review, and go back to **For You**. | "A new player has no history, so we start with popular games. One rating and the picks are personal, each with a match and a reason, like *Because you rated Elden Ring 5★*." |
| 1:05 | Still in **Window B**, scroll down **Elden Ring** to Lina's review: press **Helpful**, then write a reply such as *Malenia took me ages too.* | "Replies under reviews, one level deep and up to 300 characters." |
| 1:20 | **Window A** (Lina): reload. The bell in the header shows the new notifications. Open it, then click the new reply and answer it. | "Notifications for followers, helpful votes and replies, grouped by day. Lina's answer is tagged *Reviewer* because it is her own review." |
| 1:40 | **Library**: drag *Kingdom Come* from *Want to Play* to *Playing*, then reload. | "The library is a Kanban board. Dragging saves in the background and survives a reload. Without JavaScript the ⋯ menu does the same with a normal form." |
| 1:55 | **Lists** → *Worlds worth getting lost in* → press ↑ next to *Kingdom Come*. | "Lists are ranked. The owner moves games up or down, the ranks renumber, and a screen reader hears *is now number 4 of 5*." |
| 2:10 | Dashboard → **Pick my next game**, then **For You** → the **Taste DNA** radar and *How does Checkpoint pick these?* | "Content-based filtering: genres, gameplay tags, TF-IDF keywords and cosine similarity, so every pick can be explained." |
| 2:35 | **Members** → the **69%** ring next to Omar opens **Compare tastes**. | "Two players side by side: both taste DNAs on one radar, shared games, and whether their ratings agree." |
| 2:50 | **Window B**: log out. On the login form press *Forgot your password?* and enter the address of the account you created. | "New in 2.4: a password reset by email. The page answers the same for every address, so nobody can use it to find out who is a member." |
| 3:05 | On "Check your email", open the **development mailbox**, open the link and choose a new password. | "Without a mail service, emails land in this mailbox while we develop. The link works once, for 30 minutes, and Checkpoint stores only its hash. The reset signed the account out everywhere, and a *password changed* email arrived too." |
| 3:30 | Log in with the new password, then the account menu → **Account & security** → *Recent security activity*. | "Every sign-in, wrong password and password change is listed with the browser and the time, never the IP address. Five wrong passwords pause sign-ins and alert the member." |
| 3:45 | Open **Grand Theft Auto V**. Under Turki's review open **Report**, choose *Spam or advertising* and send it. | "Members report posts that break a rule. They can report a post once, and the author never learns who reported it." |
| 4:00 | Log out and log in as `maha@demo.checkpoint.local`. The account menu shows the posts waiting; open **Moderation**. | "Maha is a moderator. The role can only be given from the command line with `npm run admin`, so no web page can hand it out. The queue shows the most reported post first, with every reason and note." |
| 4:20 | On Turki's review keep *Spam or advertising*, press **Remove review** and confirm; open the **Moderation log**. Then reload **Window A**. | "The author is told which rule the post broke, and every reporter is told the decision; Lina was one of the reporters and just got a notification. Nobody learns which moderator decided, and the log keeps a copy of the text." |
| 4:45 | In the second terminal run `curl localhost:3000/health`, then press Ctrl+C in the `npm run dev` terminal, run `npm run dev` again and reload **Window A**. | "A health check for uptime monitors. On Ctrl+C the server finishes the requests it is answering and closes the database cleanly. Sessions live in SQLite, so the restart signs nobody out." |
| 5:10 | Second terminal: `npm test`, then `npm run lint`. | "459 automated tests. Some start real server processes, one opens a real 2.3 database, and some check that the documentation still matches the code. ESLint refuses any function with a cyclomatic complexity above 15." |
| 5:35 | `npm run load-test` (it runs for about half a minute; keep talking). | "25 members browse at the same time. The goal is 95% of pages within 300 ms, and the last line shows we are far below it; on our test machine it was about 110 ms, because profiling showed us where the time went." |
| 6:00 | `docs/TESTING.md` → *Test design*. | "We designed tests, not only wrote them: boundary value analysis of every limit found four real defects in 2.3, such as 4.5 stars being saved as 4, and basis path testing covers the password rule. A test enforces the MVC layers from the architecture document." |
| 6:30 | `docs/REQUIREMENTS.md`, section 6, then `docs/DESIGN.md`: the password reset sequence diagram and the report state diagram. | "Every functional requirement is traced to its routes, code and tests, and a test fails if the table names a test that does not exist. The UML covers the domain, the database, sequences, states, activities and deployment." |
| 6:50 | `docs/TESTING.md` → *Quality audits*. | "Measured, not guessed: 0 HTML errors on 43 pages, 0 accessibility violations, and Lighthouse performance of 93 to 99 on a simulated phone." |

## Things worth pointing at if there is time

- **Phone width:** the header links become a bottom tab bar, the board turns into a swipeable row, and ranked lists become compact rows.
- **Keyboard:** Tab through the board; every card has a ⋯ menu to move it without dragging, and the list arrows are buttons.
- **Without JavaScript:** turn JavaScript off in the browser; the board menu, replies, reports and list arrows still work as plain forms.
- **Privacy:** open *Clair Obscur: Expedition 33*; one review is by *Private member*. **Edit profile → 04 Privacy** shows the switch.
- **Moderators:** `npm run admin -- list` in the second terminal shows Maha; `npm run admin -- grant <email>` makes the account you created a moderator too, and its next page shows the Moderation link.
- **Who's playing** on a game page: you first, then people you follow; private members never appear.

## If something goes wrong

- **No demo members, or an empty moderation queue:** run `npm run seed:demo -- --reset`.
- **The bell shows no number:** the notifications were already opened; `npm run seed:demo -- --reset` brings them back.
- **"This link no longer works":** a newer link was requested, the link was used, or 30 minutes passed; ask for a new one.
- **Trailers do not play:** they need the internet; the rest of the site works offline.
- **Too many failed attempts:** the login lock lasts 15 minutes per address and email, and reset requests are limited to three per address in 15 minutes; restarting the server clears both.
