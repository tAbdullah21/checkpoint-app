# Recommendation usefulness evaluation

Release: 3.8.1. Status: **not evaluated with human participants**. No acceptance result is included.

## Acceptance metric

This is a proposed operational definition of the instructor's 70% success criterion, to align with the SRS/STS:
recruit at least ten consenting participants, each using their own account. Freeze their top five recommendations
once they have chosen favorite genres and rated at least three games they know. Each participant reads the five
game pages and independently scores how useful each recommendation is, from 1 (not useful) to 5 (very useful).
Scores of 4 or 5 count as relevant. All five scores are required per participant.

Precision@5 = relevant recommendations / 5 for each participant.
Overall usefulness = total relevant recommendations / (5 × participants) × 100.
The target is at least 70% with at least ten participants and no missing assessments. With ten participants,
at least 35 of 50 recommendations must be rated 4 or 5. Report each participant's result too.

This measures self-reported recommendation usefulness, not prediction accuracy. Displayed match percentages,
unit-test pass rates, demo users, and synthetic reviews do not count as human evaluation evidence.

## Procedure

1. Use the same app version and catalogue for the study. Record the date and explain voluntary participation.
2. Assign anonymous IDs P01 to P10 or more; do not put participant names or emails in evaluation files.
3. Each person registers their own account, chooses genres, and rates at least three familiar games honestly.
4. Export their recommendations once, before feedback. The export freezes game order, reasons and scores.
5. Let the person read each recommended game page and supply the five usefulness scores independently.
6. Enter only their scores and optional notes in the export. Do not replace games, rerun exports to improve
   results, fill blanks for them, remove unfavorable participants, or use the seeded accounts as participants.
7. Combine all completed exports with the reporting command. Record exclusions and missing responses openly.
8. Preserve the results privately. Include only anonymized aggregates in the report; evaluation/ is gitignored.

## Commands

From the project root, create an evaluation folder and export one participant's account. Replace 10 with the
participant's real database user ID (find it locally in the database, not their email address):

```bash
mkdir -p evaluation
npm --silent run evaluation:export -- P01 10 > evaluation/P01.json
```

The exporter refuses demo-domain accounts and accounts without three ratings plus favorite genres.
It uses the DATABASE_PATH from .env, or data/checkpoint.db. Inspect terminal errors: an unsuccessful redirect
may leave an empty file; retry only after correcting the setup, before the participant rates recommendations.

Open the exported JSON and replace each usefulness null with that person's whole-number score from 1 to 5.
Keep game identities, rank order and other exported fields unchanged. Repeat with independent participants.

```bash
npm --silent run evaluation:report -- evaluation/P*.json
```

The report rejects duplicate accounts/participant IDs, mixed app versions, synthetic submissions, malformed
scores and repeated games. Fewer than ten participants or any unanswered score gives pending_human_feedback,
never a passing result. Completed data reports target_met or target_not_met using the unrounded ratio.

The tool validates file structure; it cannot establish consent, identity, honest human participation or prevent
someone manually falsifying a file. Those are part of the team's study procedure. Its unit-test fixtures are
arithmetic checks only and must never be submitted as evaluation results.

## Reporting template

Record the app version, catalogue version(s), study dates, participant count, recruitment method, number of
completed assessments, per-participant Precision@5, overall usefulness, target result and qualitative feedback.
State limitations: small convenience sample, subjective ratings, genre/platform bias and snapshot metadata.
If fewer than ten people complete the study, report an incomplete pilot rather than claiming acceptance.

No evaluation scores have been collected in this release.
