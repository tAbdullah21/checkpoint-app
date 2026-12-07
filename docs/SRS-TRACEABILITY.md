# Final SRS implementation checklist

This matrix follows the 40 functional requirements and 18 non-functional requirements in **Checkpoint_SRS_Submission.pdf**, supplied for this task. Older requirement IDs in historical documentation and test comments belong to earlier milestones. They must not be used to claim final-SRS acceptance.

“Implemented” means the behaviour is present and covered by code review and relevant automated checks. It does not certify every browser gesture, a live deployment or human recommendation usefulness. Test names below are under the integration tests unless prefixed with unit/.

## Functional requirements

| ID | Requirement | Release status | Relevant automated checks |
| --- | --- | --- | --- |
| FR-01 | Register | Implemented | account, boundaries |
| FR-02 | Sign in and out | Implemented | account, security |
| FR-03 | Local password recovery | Implemented | password-reset |
| FR-04 | Account security and sessions | Implemented | account, security-activity |
| FR-05 | Profile, privacy, unique username and optional preferences | Implemented | library-profile, preferences, publishing |
| FR-06 | Personal export | Implemented | account |
| FR-07 | Account deletion | Implemented | account |
| FR-08 | Catalogue search and filters | Implemented | discovery |
| FR-09 | Game details | Implemented | discovery, reviews |
| FR-10 | Optional review and half-star rating | Implemented | half-star-ratings, reviews |
| FR-11 | Own rating edits/deletion | Implemented | reviews |
| FR-12 | Arithmetic community scores | Implemented | reviews; unit/community-rating |
| FR-13 | Score labels and sources | Implemented | half-star-ratings; unit/community-rating |
| FR-14 | Library statuses and controls | Implemented | library-profile |
| FR-15 | Four favourites | Implemented | library-profile |
| FR-16 | Ordered game lists | Implemented | community |
| FR-17 | Tier lists and export | Implemented | versus-tiers |
| FR-18 | Follow members | Implemented | community |
| FR-19 | Helpful votes | Implemented | community |
| FR-20 | Review replies | Implemented | community |
| FR-21 | Private notifications | Implemented | notifications |
| FR-22 | Game and taste comparisons | Implemented | compare, versus-tiers |
| FR-23 | Content reports | Implemented | moderation |
| FR-24 | Moderation roles and reasons | Implemented | moderation |
| FR-25 | Python ranking | Implemented | discovery; unit/python-matching |
| FR-26 | Top five and additional matches | Implemented | discovery |
| FR-27 | Known/hidden game exclusions | Implemented | preferences; unit/python-matching |
| FR-28 | Refresh on changed inputs | Implemented | preferences; unit/community-rating, unit/release-maintenance |
| FR-29 | Hide and restore | Implemented | preferences |
| FR-30 | Cold start and failure fallback | Implemented | discovery; unit/python-matching |
| FR-31 | Light/dark themes | Implemented | redesign; unit/theme |
| FR-32 | Operator catalogue maintenance | Implemented | unit/release-maintenance |
| FR-33 | Review aspects, hours and spoilers | Implemented | reviews-hub |
| FR-34 | Reviews hub sorting/filtering | Implemented | reviews-hub |
| FR-35 | Player statistics/achievements | Implemented | home; unit/progression |
| FR-36 | Personal Wrapped | Implemented | unit/wrapped-activity |
| FR-37 | Wishlist/recommendation picker | Implemented | home, discovery |
| FR-38 | Public member directory | Implemented | community, compare |
| FR-39 | Public and following activity | Implemented | security-activity |
| FR-40 | Guest home/member dashboard | Implemented | home |

FR-03 is explicitly a separate local test-mailbox workflow in the SRS. Version 1.1 also implements real SMTP delivery; the operator must configure provider credentials and a verified sender before publishing. FR-17 PNG export and FR-31 browser persistence also require real-browser acceptance; server tests alone cannot prove them. FR-26 supports fewer than five eligible games with guidance. FR-32 is an operator command, not a public administration endpoint.

## Non-functional requirements

| ID | Requirement | Evidence and remaining acceptance |
| --- | --- | --- |
| NFR-01 | Browse/detail/library p95 under 2 seconds | Load harness supplied; record route-specific results on the target host. |
| NFR-02 | Updates p95 under 2 seconds and durable writes | Transaction/constraint, restart and load checks; measure update latency on host. |
| NFR-03 | Matching p95 under 5 seconds | Async five-second process limit, validated output and cached fallback. Measure fresh and cached successful requests separately on host. |
| NFR-04 | Five concurrent users for 30 minutes | Harness supports this duration and an expanded dataset; the full acceptance run remains pending. |
| NFR-05 | At least 70% useful with 10 people | Evaluation export/report tools supplied. Real participant study pending; no fabricated scores. |
| NFR-06 | Password and secret protection | Hash, export, security and reset tests. |
| NFR-07 | Ownership and privacy | Account, community, moderation and privacy tests. |
| NFR-08 | Validated inputs, escaped output, SQL and CSRF protection | Boundary and security tests; lint/syntax checks. |
| NFR-09 | HTTPS and session security | Production session tests; verify actual TLS/proxy settings on host. |
| NFR-10 | Abuse controls and production configuration | Login limits, production checks, private-data exclusion and random-secret setup. |
| NFR-11 | Data integrity | Unique constraints, foreign keys, database integrity and migration tests. |
| NFR-12 | Cloud availability for 30 minutes | Health endpoint supplied; live two-device/cloud acceptance pending. |
| NFR-13 | Consistent backup and recovery under 30 minutes | Online SQLite backup and restore tested on a disposable database. Separate storage and timed host recovery still required. |
| NFR-14 | Restart persistence/failure handling | Restart tests, asynchronous Python fallback and FULL SQLite synchronization. |
| NFR-15 | Maintainable structure | Separate routing, data modules, Python matching, templates and tests. |
| NFR-16 | Reproducible setup/maintenance | Lockfile, setup command, operating instructions and verification scripts. |
| NFR-17 | Browser/device portability | Responsive implementation and structural tests. Chrome, Firefox and Safari at 360/768/1440 widths in both themes remain a manual acceptance matrix. |
| NFR-18 | Cloud hosting | Node/Python/SQLite Docker configuration and deployment instructions supplied; actual cloud provisioning remains pending. |

## Final acceptance tasks

- [ ] Deploy with HTTPS and persistent storage, verify a second laptop can sign in, and test restart persistence.
- [ ] Run the full 30-minute workload with at least 20 accounts, 100 games and 500 combined library/rating records; retain response-time, error and database-integrity results.
- [ ] Measure fresh versus cached matching separately. Do not include fallback results as successful Python matching.
- [ ] Complete the independent 10-person recommendation study using frozen suggestions and the evaluation procedure.
- [ ] Test Chrome, Firefox and Safari at the required widths, both themes, keyboard stars, touch stars, library menus/dragging and PNG export.
- [ ] Perform and time a restore from a backup kept separately from the host.

Use the operations guide for deployment and recovery and the existing recommendation-evaluation guide for the human study. Do not mark these tasks complete just because the automated tests pass.
