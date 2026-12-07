> Historical milestone document. For version 1.0, use the README and docs/SRS-TRACEABILITY.md. Demo data is not included in the GitHub package; the private package preserves real users.

# Checkpoint 3.9.0 handoff

## Completed in this update

- Private profiles return a generic identity before the database row reaches the template. Names, join dates,
  bios and gaming IDs are unavailable to other viewers of that page. Owners retain their own full profile.
- Guest and signed-in regression checks cover identity exposure, title metadata and owner access.
- The existing nine-member demo community is populated in the distributed local database, with reviews,
  libraries, tier lists, follows, replies, lists, notifications and moderation examples.
- A footer identifies fictional demo profiles/activity while that demo community exists.
- Evaluation exports and reports support a proposed 70% human-usefulness criterion without generated scores.
- Version metadata, current documentation and a safe GitHub handoff procedure are updated.

## Existing installations

Stop your server and back up your database first. Copy source files while keeping your own .env and database.
Do not overwrite an existing database with the sample one. Run npm ci, then npm run seed:demo to add the fictional
community non-destructively; running it again skips existing demo data. Run npm run dev to start.
Use npm run seed:demo -- --reset only when you intentionally want to replace demo users and their interactions.
Use npm run seed:demo -- --remove to remove the sample community. Neither option is needed for a normal start.

## First run of the distributed package

The supplied data/checkpoint.db contains fictional demo data only, never the owner's personal account. Install
with npm ci, copy .env.example to .env, set your own session secret, then run npm run dev. Sign in as
lina@demo.checkpoint.local with Checkpoint2026, or register a new account. Maha is a demo moderator.
Demo passwords are published for local demonstration. Remove demo users before a real public deployment.

## GitHub handoff

Create a separate branch from the team's current main and copy this release's source files into that checkout.
Also remove the two files removed since 0.9.0 (public/css/styles.css and views/profile.ejs); the new split styles
and shared member template replace them. Preserve your checkout's .git folder and unrelated work. Do not copy
the bundled database, .env, node_modules or evaluation feedback. Inspect git status and the diff before committing.

```bash
git switch -c update-3.9.0
npm ci
npm run verify
git status
git add .
git commit -m "Add Checkpoint 3.8.1 community and privacy update"
git push -u origin update-3.9.0
```

Open a pull request to main. Suggested title: Checkpoint 3.9.0: community features, private profiles and evaluation.
In its description list the added features, automated checks and the manual checks still outstanding. Do not
claim that a second reviewer approved it until that review occurs. No remote repository was changed by preparing
this package.

## Still outstanding

- Human recommendation usefulness study, at least ten participants. No 70% result is claimed.
- Full browser/mobile acceptance on MacBook and phone: menus, drag/drop, tier image export, trailers and motion.
- Python matching is implemented in 3.10. Review final SRS/STS wording and record removal of the optional Ask AI feature.
- Real outbound email service, production hosting, backup/restore verification and final console-platform data QA.
- Team review and actual pull request on GitHub.

The separate 3.8 review's load test met its local target. Browser screenshots, accessibility audits and historical
performance measurements supplied by the colleague were not newly certified by this maintenance update.
