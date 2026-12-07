# Checkpoint JSON API

Checkpoint answers in JSON in four places:

1. **The read-only API** under `/api/`, used by the instant search and the search palette.
2. **Form endpoints** for the library and ranked lists. They are the same URLs the plain HTML forms post to; when the request sends `Accept: application/json` (as `public/js/main.js` does), they answer in JSON instead of redirecting.
3. **The health check** `GET /health`, for uptime monitors and load balancers (new in 2.4).
4. **"Download my data"** `GET /account/export`, a JSON file with everything Checkpoint stores about the member.

## Read-only API

All responses under `/api/` are JSON with `Cache-Control: no-store`. Unknown paths answer `404 {"error": "Not found"}`.

### Game summary object

Most endpoints return games in this shape:

```json
{
  "slug": "elden-ring",
  "title": "Elden Ring",
  "year": 2022,
  "genre": "Action RPG",
  "rating": 4.8,
  "reviewCount": 3,
  "image": "/images/covers/elden-ring.jpg",
  "thumbnail": "/images/covers/thumbs/elden-ring.webp",
  "url": "/games/elden-ring"
}
```

`rating` is the member average once members have rated the game, otherwise the catalogue score. `thumbnail` (new in 2.3) is a 400 px wide WebP version of the cover, or the same value as `image` when no thumbnail exists.

### `GET /api/search?q=<text>`

Up to six games whose title, genre or gameplay tags contain the text (at least two characters).

```json
{ "query": "souls", "results": [ { "slug": "elden-ring", "title": "Elden Ring", "...": "..." } ] }
```

### `GET /api/games?query=<text>&genre=<genre>`

All games, optionally filtered like the catalogue page.

```json
{ "count": 60, "games": [ ... ] }
```

### `GET /api/games/:slug`

One game with its description, platforms, tags, trailer and reviews. Reviews by members with a private profile show `"author": "Private member"`.

```json
{
  "slug": "elden-ring",
  "title": "Elden Ring",
  "description": "Explore a vast dark-fantasy world ...",
  "platforms": ["steam", "playstation", "xbox"],
  "tags": ["open world", "soulslike", "fantasy", "difficult", "exploration"],
  "trailer": "https://www.youtube-nocookie.com/embed/qqiC88f9ogU",
  "reviews": [ { "id": 4, "rating": 5, "text": "...", "author": "Lina Al-Harbi", "likes": 4, "updatedAt": "2026-09-27 10:12:00" } ]
}
```

`404 {"error": "Game not found"}` for an unknown slug.

### `GET /api/stats`

Community numbers shown on the homepage.

```json
{ "members": 7, "reviews": 24, "tracked": 35, "lists": 6, "games": 60 }
```

### `GET /api/me/recommendations`

The signed-in player's recommendations (uses the session cookie). `401 {"error": "Log in to get recommendations"}` for guests.

```json
{
  "coldStart": false,
  "tasteDna": [ { "label": "RPG", "share": 17 } ],
  "recommendations": [
    { "slug": "monster-hunter-wilds", "title": "Monster Hunter Wilds", "match": 89,
      "reason": "Because you rated Elden Ring 5★", "traits": ["Action RPG", "Fantasy", "Difficult"], "...": "..." }
  ]
}
```

The Ask AI endpoints `/ask` and `/api/ask` were removed in 3.10 and return 404.

## Form endpoints that answer in JSON

These need a signed-in member and a request from Checkpoint itself (the same-origin check applies, as for every POST). The body is a normal form (`application/x-www-form-urlencoded`). Every answer has `ok` and, for the library, a `message` ready to show in a toast.

| Endpoint | Form fields | Success (200) |
| --- | --- | --- |
| `POST /library/:slug/add` | `status` (optional, default `want_to_play`) | `{ ok, message, slug, status, statusLabel, statusClass, isFavorite }` |
| `POST /library/:slug/update` | `status`, `isFavorite=on` (optional) | `{ ok, message, slug, status, statusLabel, statusClass, isFavorite }` |
| `POST /library/:slug/remove` | none | `{ ok, message, slug }` |
| `POST /lists/:id/items/:slug/move` | `direction` (`up` or `down`) | `{ ok: true, position, total }`, the game's new rank (1 = first) and the number of games |

Example:

```json
{
  "ok": true,
  "message": "Kingdom Come: Deliverance II is now marked as Playing.",
  "slug": "kingdom-come-deliverance-2",
  "status": "playing",
  "statusLabel": "Playing",
  "statusClass": "status-playing",
  "isFavorite": false
}
```

Refusals have the shape `{ "ok": false, "message": "…" }`:

| Status | When |
| --- | --- |
| 400 | Unknown status (`Choose a valid library status.`) or direction (`Choose up or down.`). |
| 401 | The session has ended (`Log in to start building your game library.`, `Log in to manage your lists.`). |
| 404 | The game is not in your library, or the list is not yours or does not exist. |
| 409 | A fifth favourite (`You can choose up to four favorite games. Remove one before adding another.`), or a game that cannot move further. |

Without `Accept: application/json` the same endpoints redirect back with a notice (Post/Redirect/Get).

## Health check

### `GET /health`

For uptime monitors and load balancers. It needs no login, is never cached and never creates a session, so a monitor can call it every few seconds.

```json
{ "status": "ok", "version": "2.4.0", "uptimeSeconds": 3600, "database": "ok" }
```

| Status | When |
| --- | --- |
| 200 | The server runs and the database answers a query. |
| 503 | The database does not answer: `{ "status": "unavailable", "version": "2.4.0", "uptimeSeconds": 3600, "database": "unavailable" }`, so a load balancer stops sending visitors. |

While the server is stopping (after `SIGTERM` or `SIGINT`), it accepts no new connections, so the check fails like any other request.

## Account export

### `GET /account/export`

Signed-in members only. The browser saves a file named `checkpoint-data-YYYY-MM-DD.json`. Its `format` field names the version of the layout, so a program that reads the file knows which fields to expect:

| Format | Since | Top-level fields |
| --- | --- | --- |
| `checkpoint-account-export/1` | 2.3 | `format`, `exportedAt`, `account`, `library`, `reviews`, `replies`, `helpfulVotesGiven`, `lists`, `following`, `followerCount`, `activity` |
| `checkpoint-account-export/2` | 2.4 | everything in version 1, plus `securityActivity`, `reportsMade` and `moderationOfYourPosts` |
| `checkpoint-account-export/3` | 3.8 | everything in version 2; each review also has `details`: its aspect scores, hours played, platform and spoiler warning, or `null` |

```json
{
  "format": "checkpoint-account-export/3",
  "securityActivity": [ { "event": "sign_in", "browser": "Chrome on Windows", "userAgent": "Mozilla/5.0 …", "at": "2026-10-16T09:12:00.000Z" } ],
  "reportsMade": [ { "about": "review", "link": "/games/grand-theft-auto-v#review-31", "reason": "spam", "note": null, "status": "open", "reported": "2026-10-15T20:02:00.000Z", "decided": null } ],
  "moderationOfYourPosts": [ { "decision": "removed", "post": "reply", "game": "Elden Ring", "reason": "spam", "text": "…", "decided": "2026-10-15T18:40:00.000Z" } ]
}
```

Dates are ISO 8601 in UTC. The file never contains the password hash or a reset link, and it never names members with a private profile, the members who reported a post, or the moderator who decided.

## Errors

| Status | When |
| --- | --- |
| 400 | A form value is not allowed (form endpoints). |
| 401 | Login required (`/api/me/recommendations` and the form endpoints). |
| 403 | A state-changing request came from another website. |
| 404 | Unknown game, list or API path. |
| 409 | The change conflicts with a rule (four favourites, the end of a list). |
| 413 | The request body is larger than 20 KB. |
| 500 | Unexpected error; the response never includes internal details. |
| 503 | `GET /health` only: the database does not answer. |
