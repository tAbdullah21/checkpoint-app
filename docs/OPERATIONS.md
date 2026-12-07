# Operating Checkpoint 1.1

## Cloud deployment

Use a cloud host with a persistent disk, Node.js 24+, Python 3.10+, HTTPS and a long-running process. A static host such as GitHub Pages cannot run this server. This release has not been deployed to a cloud account on your behalf.

1. Upload the GitHub source package to your private or public repository. Exclude all real databases and secrets.
2. Set the build command to `npm ci --omit=dev` and the start command to `npm start`. Alternatively build the included Dockerfile. The Docker image is supplied but was not executed in this environment.
3. Attach a persistent writable disk. Set DATABASE_PATH to its absolute checkpoint.db path. Use one application instance with this SQLite file, not multiple independent replicas or ephemeral storage.
4. Set NODE_ENV=production, a new random SESSION_SECRET (at least 32 characters), PUBLIC_URL to the public HTTPS origin, and PYTHON_BIN to python3. Set TRUST_PROXY=1 only behind exactly one trusted HTTPS reverse proxy; otherwise retain 0. Do not expose the underlying HTTP port directly to the internet.
5. Stop the app before privately transferring your cleaned database to the persistent disk. Ensure the service user can write the database and its directory. Do not put the database into the Docker image or Git repository.
6. Start the service, check `/health`, register and sign in from a second laptop, and confirm saved changes survive a restart. Secure cookies require HTTPS in production.
7. Choose the moderator account using the admin command in the README. Configure the SMTP settings in [Publishing](PUBLISHING.md), run the preflight command and verify delivery to your own inbox before offering public password recovery. The development mailbox is intentionally absent in production.
8. Run the acceptance checklist, including 30-minute multi-user availability and persistence, on the actual host. Keep backups on separate storage.

For local production configuration generation, start without an existing configuration:

```bash
npm run setup -- --production https://your-public-domain.example
```

A laptop tunnel can be used for demonstrations, but availability depends on the laptop and is not evidence of persistent cloud hosting.

## Backup and recovery

The backup command uses SQLite's online backup API, so committed WAL data is included even while the app is running. Choose a new filename each time. Transfer backups to separate private storage and restrict access because they contain personal data and password hashes.

```bash
npm run db -- backup ../checkpoint-backup.db
npm run db -- check
```

For recovery, stop every app process first (Ctrl+C or the hosting service stop control). The flag below is your assertion that the app is stopped; it cannot stop another machine's processes. Restore validates integrity, saves a recovery copy of the current database, restores the snapshot, and clears sessions/reset links. Users must sign in again.

```bash
npm run db -- restore ../checkpoint-backup.db --app-stopped
npm run db -- check
npm start
```

Test recovery to a disposable DATABASE_PATH before relying on it. Verify an account, rating and library entry after restoration and record the recovery time. Do not publish recovery copies.

## Catalogue maintenance

Back up first. An operator can add or update a game using a UTF-8 JSON file with the full set of fields below. The slug is the stable key; updates retain its ID and all member associations. Managed entries are protected from bundled seed refreshes on restart. The source records where the operator checked the metadata; it does not automatically label the score as Steam.

```json
{
  "slug": "example-game",
  "title": "Example Game",
  "year": 2026,
  "genre": "Adventure",
  "rating": 4.0,
  "image": "/images/covers/example-game.jpg",
  "description": "A verified description of the game.",
  "platforms": "steam",
  "tags": "exploration,puzzle",
  "source": "https://publisher.example/game"
}
```

```bash
npm run catalog:manage -- add game.json
npm run catalog:manage -- update game.json
```

Use add only for new slugs and update only for existing ones. Supply a local image or let the missing-artwork placeholder appear. Existing bulk catalogue synchronization remains available. Never run demo seeding against your real database; it is retained only for disposable development and test environments.

## Progression rules

XP is computed from current saved activity: 10 per tracked game, 30 per completed game, 20 per rating/review, 5 per helpful vote received, 15 per list and 10 per follower. These contributions can overlap. Level is floor(sqrt(XP / 40)) + 1. Removing activity can lower XP. Achievements use saved counts; Wrapped uses Checkpoint activity, not automatically imported platform playtime.

## Acceptance load run

The harness creates an isolated database with 20 accounts, more than 100 games and more than 500 combined library/rating records. It never uses your real users. Five concurrent sessions browse and submit changes; the report includes route timings, HTTP errors and a final integrity check.

```bash
npm run load-test -- --members=5 --seconds=1800 --p95=2000
```

Keep the complete output. This local run does not establish availability on a separate cloud host or independently establish the fresh/cached recommendation p95. Use the target deployment for final acceptance.

## Dependency maintenance

The lockfile includes patched body-parser and qs releases. A minimatch override selects version 11.0.1 or newer to address the development-tool advisory; lint and tests validate it with Node 24. Re-run the audit when updating dependencies.
