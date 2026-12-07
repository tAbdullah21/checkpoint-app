# Checkpoint 1.3

A gaming community website with personal libraries, half-star ratings, optional reviews and Python game recommendations.

## First run in VS Code

Install Node.js 24 or newer and Python 3.10 or newer. Extract the ZIP, open the **checkpoint-1.3** folder in VS Code, then open Terminal → New Terminal:

```bash
npm ci
npm run setup
npm start
```

Open http://localhost:3000. On later runs, use `npm start`. Stop with Ctrl+C. Python uses its standard library, so no pip installation or AI API key is required. Setup creates a private configuration and a random session secret. If configuration already exists, setup preserves it.

The **private package** contains the cleaned uploaded database: six existing accounts, their passwords, 52 library entries and 23 ratings are retained. Nine known demo accounts and their dependent content were removed. Existing users sign in again. The **GitHub source package** contains no accounts or database and creates a fresh catalogue on first launch. Do not upload the private package, database, backups or configuration to GitHub.

## Included

- Accounts, profiles, privacy controls, password changes, session management, JSON export and account deletion.
- Optional onboarding; searchable catalogue; game details with media and related games.
- Swipeable 0.5–5 ratings, optional reviews, review aspects, playtime, platform and spoilers. Community averages use actual member ratings; games without ratings retain the catalogue score.
- Four library statuses, favourites, ordered lists, tier lists and PNG export.
- Python content-based recommendations: top five eligible matches, more suggestions, explanations and private hide/restore feedback. Clear popular suggestions when there is insufficient history or matching is unavailable.
- Follows, helpful votes, replies, notifications, member discovery, activity, comparisons and moderator decisions with recorded reasons.
- Statistics, achievements, Wrapped, a wishlist game picker, responsive pages and light/dark themes.
- Health checks, consistent database backup/restore, operator catalogue maintenance and automated checks.

## Tools and libraries

| Tool | Purpose and why it is used |
| --- | --- |
| Node.js | Runs the server; its built-in SQLite driver avoids a separate database service. |
| Express | Handles pages, forms, routing and middleware. |
| EJS | Renders server-side HTML using reusable templates. |
| express-session | Manages server-side sign-ins with a persistent SQLite session store. |
| bcryptjs | Stores salted password hashes instead of passwords. |
| compression | Compresses HTTP responses to reduce transfer size. |
| dotenv | Loads private environment configuration. |
| Nodemailer | Sends password-reset and security emails through authenticated SMTP. |
| Python | Computes content similarity and explained game matches locally. |
| SQLite | Stores accounts and community data with transactions and constraints. |
| HTML, CSS, browser JavaScript | Provide responsive pages, drag controls, stars and themes without a frontend build. |
| ESLint and Node test runner | Check code quality and automated unit/integration behaviour. |
| GitHub Actions | Runs checks on pushes and pull requests. |
| Docker | Optional repeatable Node/Python server environment. |

## Checks and operations

```bash
npm run verify
npm run db -- check
npm run db -- backup ../checkpoint-backup.db
```

Choose an existing account as moderator with `npm run admin -- grant your-email@example.com`. No demo account is granted access automatically. See [Operations](docs/OPERATIONS.md) for cloud setup, backups and catalogue editing, and [SRS checklist](docs/SRS-TRACEABILITY.md) for requirement coverage and remaining acceptance work.

Password recovery sends real emails when SMTP is configured. Without SMTP, local development uses the test mailbox; public recovery reports temporary unavailability. See [Publishing](docs/PUBLISHING.md) for the required settings and final checks. Human recommendation usefulness and live cloud/device acceptance still require real testing.

## New in 1.3

Small usability improvements without changing the existing pages or workflows: search cancels outdated requests, connection failures have clearer messages, slow background saves stop waiting after 20 seconds, and notifications pause while hovered or focused. Error notifications remain visible longer and have larger dismiss buttons. Existing accounts and data are preserved.

## New in 1.2

New users choose a required unique username during registration. Names are saved lowercase and checked on the server, including simultaneous claims. Validation errors keep the entered name, email and username. Existing users keep their usernames and can still change them in Edit profile. Sign-in continues to use email and password.

## Included from 1.1

- Unique editable @usernames in profiles, member search and personal exports. Existing accounts receive a player_ID handle that can be changed under Edit profile. Email remains the login identifier.
- Real SMTP password-reset and password-change emails through Nodemailer, with TLS, bounded connection timeouts and private failure logging.
- Password replacement, reset-token consumption and session revocation happen in one database transaction.
- A publishing preflight checks the runtime, HTTPS origin, writable data directory and SMTP connection/authentication.

### Email settings

Set SMTP_HOST (provider server), SMTP_PORT (587 for STARTTLS or 465 for immediate TLS), SMTP_USER, SMTP_PASS (provider SMTP credential or app password), and MAIL_FROM (verified sender address). Set PUBLIC_URL to the public HTTPS origin. Keep credentials in your private environment settings. Nodemailer is the seventh runtime dependency and provides authenticated SMTP delivery.
