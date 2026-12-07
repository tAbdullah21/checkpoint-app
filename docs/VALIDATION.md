# Release validation: Checkpoint 1.3

Validated on Linux on 3 November 2026. This is a small browser usability update; server workflows and the database schema are unchanged.

- All 578 Node tests passed in the coverage run, including 11 new browser-helper regression tests. The preceding ordinary test run passed 575 tests; the final three search cases were also run separately and in coverage.
- Seven Python tests and 191 HTTP smoke checks passed.
- 132 JavaScript files passed syntax checks; ESLint passed.
- Server-module coverage: 97.42% lines, 88.68% branches, 97.69% functions. Browser interaction is not included in these percentages.
- npm audit reported zero vulnerabilities at verification time.
- Regression checks exercise actual browser helper code with controlled requests: invalid sessions, server validation, malformed responses, network failures, timeouts awaiting headers or body, cancelling obsolete search requests, closing search, and search failure feedback.
- The private release database is byte-for-byte identical to the supplied 1.2 release database. Integrity and foreign-key checks passed; real accounts, password hashes, libraries and reviews are retained.
- Visual browser verification was not completed: the Chromium download failed in this environment. Check the search dialog and notification controls on your own desktop and phone before publishing.
- Existing cloud, real SMTP-provider and human acceptance limitations below still apply. No external email was sent and no live deployment was changed.

## Previous release validation: Checkpoint 1.2

Validated on Linux with Node.js 24.22.1 and Python 3.12.14 on 1 November 2026.

- 567 Node unit/integration tests passed, with zero failures or skips.
- Seven Python tests passed.
- 191 HTTP smoke checks passed.
- 131 JavaScript files passed syntax checks; ESLint passed.
- Measured server-module coverage: 97.46% lines, 88.62% branches, 97.92% functions. These percentages do not represent browser interaction coverage.
- Final npm audit: zero reported vulnerabilities at verification time.
- The cleaned supplied database starts successfully; health, home, catalogue, game details, reviews and members return HTTP 200.
- All six real users, 52 library entries and 23 ratings were compared field-for-field with the original and preserved. Password hashes were compared privately and never printed. Nine exact known demo accounts were removed. Integrity and foreign-key checks passed. The original uploaded database was unchanged.
- Active sessions and pending reset links were cleared for the distributed private database; retained users sign in again.
- Online backup/restore was tested on a disposable WAL database. Operator updates preserve game IDs and survive a new process startup.

## Previous version 1.0 workload evidence

Version 1.0 (before the username/SMTP additions) was exercised for 60 seconds with five concurrent signed-in sessions against 20 accounts, 1,020 games and 626 combined records. It served 2,935 requests with zero failures. Overall p95 was 504 ms, with 49 requests per second. SQLite integrity and foreign keys remained valid. This is a short local engineering check, not the required 30-minute cloud acceptance run. Fresh and cached recommendations were not separated in this measurement.

## Version 1.1 additions verified

- Unique usernames are generated for existing accounts without changing their original fields. Duplicate and reserved usernames are rejected; private profiles remain hidden from public search; account exports include the username.
- An isolated local SMTP server received the password-reset email. The HTTP test followed its link, reset the password, rejected reuse, checked the new login and invalidated existing sessions. A password-change notification was received too.
- SMTP options require TLS outside the test environment. Failure tests verify that recipient addresses, tokens and credentials are absent from error logs.
- A fresh npm audit completed after the temporary network interruption and reported zero vulnerabilities. This is a point-in-time result, not a future guarantee.
- Real provider authentication, sender authorization and inbox delivery require the owner's SMTP configuration and remain unverified. No external email was sent to a real user during these tests.

## Version 1.1 short workload check

Five concurrent sessions ran for 30 seconds against 20 accounts, 1,020 games and 626 combined records. The run served 1,671 requests, with overall p95 438 ms. The full per-route report showed zero errors, and database integrity remained valid. This is a short local check, not full cloud or 30-minute SRS acceptance.

## Version 1.2 registration checks

Registration now requires a chosen username. HTTP tests cover the labelled required field, lowercase storage, profile/export display, missing and invalid inputs, reserved names, case-insensitive duplicates, preserved form values, and simultaneous claims. Exactly one simultaneous claim succeeds and the other receives a validation error. Existing account, username, password, library and rating records were compared with version 1.1 and preserved.

## Limits

Automated tests use disposable accounts and databases. No real user's password was needed. Actual Windows installation, Chrome/Firefox/Safari interaction, touchscreen gestures, the full 30-minute acceptance workload, independent human recommendation usefulness, and live cloud deployment have not been certified. Docker configuration is supplied but was not executed because Docker was unavailable. Follow the final SRS checklist before claiming full acceptance.
