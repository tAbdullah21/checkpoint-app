# Python game matching (3.10)

Node.js/Express owns the application, SQLite access and EJS rendering. `lib/recommendations.js` collects catalogue metadata and the member's library statuses, favourites, numerical ratings, favourite genres and preferred platform. `lib/python-matching.js` passes these as JSON to `python/matching.py` through stdin and reads JSON from stdout. No shell is invoked and Python receives no account names, emails, passwords or written reviews.

## Algorithm

Python builds weighted feature vectors using genre (2), genre words (1.2), gameplay tags (1), platform (.15), release era (.3) and description TF-IDF keywords. Each vector is normalized. The taste profile combines library status weights (completed 1, playing .8, played .7, wishlist .35), favourite bonus .6 and rating feedback `((rating - 3) / 2) * 1.2`, including half stars. Favourite genres add .8 and preferred platform adds .5. Nonpositive aggregate features are removed before normalization.

Python computes cosine similarity and blends it with rating quality: `0.82 * similarity + 0.18 * rating / 5`. Match badges show `100 * (1 - (1 - score)^2)`, rounded to an integer. This is a heuristic match score, not measured accuracy or a probability. Explanations name a positively rated/played similar game or matching preferences/traits. All saved or rated games are excluded from recommended picks. The first five are featured; up to seven additional picks follow without duplicates. Smaller catalogues may produce fewer results.

Without usable taste inputs, Python returns popular games without personal match percentages. Low ratings reduce the associated feature weights. Genre and platform preferences are soft ranking signals, not availability guarantees. Imported platform metadata may be incomplete.

## Tools and setup

- Python 3.10+: executes matching. Standard-library `json` handles the protocol, `math` handles normalization/cosine/TF-IDF, `re` tokenizes text, and `collections.Counter` counts document and term frequency. No pip install is required.
- Node.js `child_process.spawnSync`: executes the local Python program with argument arrays and a five-second timeout, bounded output, no shell and no API key.
- SQLite: remains accessed by Node.js only, keeping authorization and data ownership in one place.
- EJS: renders the existing cards, explanations and match badges.
- Python `unittest` and Node.js `node:test`: verify ranking and the bridge, including missing/failed/timed-out Python.

`PYTHON_BIN` defaults to `python3`. Set it to your interpreter's executable or absolute path if needed (for example `python` on Windows). Do not include command-line arguments in this setting. Run `python3 --version`, `npm ci`, then `npm start`.

The adapter caches results by catalogue version and taste inputs. A changed library, rating, preference or catalogue invalidates the cached result. Up to 300 members are cached. A Python failure produces popular suggestions with no personal percentages and a For You status notice; failures are cached for 30 seconds before retrying. The evaluation export refuses fallback results.

The synchronous bridge can block Node's event loop on a cache miss for up to the timeout. This is suitable for the local college demonstration, but a production deployment with many simultaneous users should use an asynchronous worker or service. Python ranking uses sparse dictionaries and runs locally. No model training, external AI provider or generative chat is involved.

Social member-to-member taste comparisons, game-to-game similarity and Versus still use the existing JavaScript utilities. All personal game ranking and badge scores use Python. This keeps unrelated features stable while implementing the proposal's Python game-matching module.

## Verification and acceptance

Run `npm run test:python`, `npm test`, `npm run check`, `npm run lint` and `npm run test:smoke`.

Sign in, rate games and select genres, then open For You: verify five ranked matches, extra picks below, no duplicates or known games, and no Ask AI button. Save a pick and reload: it should disappear from recommendations. Temporarily use a nonexistent PYTHON_BIN and restart to verify the popular-games fallback. Visual browser acceptance remains a manual check.

The existing human evaluation protocol still requires at least ten real participants and a 70% usefulness result. This release does not claim that target has been achieved. Historical counts and performance measurements in older documentation describe their named releases, not this Python version.

## Private feedback (3.12)

The Node bridge sends dismissed slugs as taste inputs. Python excludes these from picks and applies a modest negative weight (-0.35) to their features before profile normalization. Saved or rated games override that negative signal, avoiding conflicts with explicit positive feedback. Restoring a game removes the dismissal signal and invalidates cached recommendations. Dismissals are private and do not publish reviews.
