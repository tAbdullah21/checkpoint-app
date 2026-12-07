# Checkpoint design

UML models of Checkpoint 2.4: the domain, the database, how the main use cases run, the states that matter, and how the system is deployed. [ARCHITECTURE.md](ARCHITECTURE.md) describes the layers and modules in prose; [REQUIREMENTS.md](REQUIREMENTS.md) lists the requirements these models implement.

All diagrams are [Mermaid](https://mermaid.js.org/), which GitHub draws directly from this file. Each one is checked by the Mermaid parser before a release (see [TESTING.md](TESTING.md#documentation-checks)).

## 1. Domain model (class diagram)

The concepts players talk about and how they relate. Multiplicities follow UML; a filled diamond means the part is deleted with its owner, and an arrow shows which side knows about the other. The enumerations are the types used by the attributes.

```mermaid
classDiagram
  direction TB

  class Member {
    +name: String
    +email: String
    +passwordHash: String
    +bio: String
    +gamingIds: String[0..3]
    +preferredPlatform: Platform
    +favoriteGenres: String[0..5]
    +profilePublic: Boolean
    +role: Role
    +joinedAt: DateTime
  }
  class Game {
    +slug: String
    +title: String
    +releaseYear: Integer
    +genre: String
    +catalogueScore: Real
    +description: String
    +platforms: Platform[1..3]
    +tags: String[*]
  }
  class LibraryEntry {
    +status: Status
    +isFavorite: Boolean
    +addedAt: DateTime
    +updatedAt: DateTime
  }
  class Status {
    <<enumeration>>
    WANT_TO_PLAY
    PLAYING
    PLAYED
    COMPLETED
  }
  class Platform {
    <<enumeration>>
    STEAM
    PLAYSTATION
    XBOX
  }
  class NotificationType {
    <<enumeration>>
    FOLLOW
    REVIEW_LIKE
    REVIEW_COMMENT
    CONTENT_REMOVED
    REPORT_RESOLVED
    SECURITY
  }
  class Role {
    <<enumeration>>
    MEMBER
    ADMIN
  }
  class ReportReason {
    <<enumeration>>
    SPAM
    ABUSE
    SPOILERS
    OFF_TOPIC
  }
  class SecurityEventType {
    <<enumeration>>
    ACCOUNT_CREATED
    SIGN_IN
    SIGN_IN_FAILED
    LOCKED
    PASSWORD_CHANGED
    RESET_REQUESTED
    PASSWORD_RESET
    SIGNED_OUT_OTHERS
  }
  class ActivityType {
    <<enumeration>>
    LIBRARY_ADD
    STATUS_CHANGE
    REVIEW
    FOLLOW
    LIST_CREATE
    LIST_ADD
  }
  class Review {
    +stars: Integer[1..5]
    +text: String
    +writtenAt: DateTime
    +updatedAt: DateTime
  }
  class Reply {
    +body: String
    +postedAt: DateTime
  }
  class GameList {
    +title: String
    +description: String
    +updatedAt: DateTime
  }
  class ListEntry {
    +position: Integer
    +addedAt: DateTime
  }
  class Notification {
    +type: NotificationType
    +key: String
    +detail: String
    +readAt: DateTime[0..1]
    +createdAt: DateTime
  }
  class Report {
    +reason: ReportReason
    +note: String
    +status: open or kept
    +reportedAt: DateTime
    +resolvedAt: DateTime[0..1]
  }
  class ModerationDecision {
    +action: remove or keep
    +reason: ReportReason[0..1]
    +textCopy: String
    +reportCount: Integer
    +decidedAt: DateTime
  }
  class SecurityEvent {
    +type: SecurityEventType
    +browser: String
    +at: DateTime
  }
  class PasswordReset {
    +tokenHash: String
    +expiresAt: DateTime
  }
  class Activity {
    +type: ActivityType
    +detail: String
    +createdAt: DateTime
  }
  class Session {
    +sid: String
    +expiresAt: DateTime
    +device: String
  }

  Member "1" *-- "0..*" LibraryEntry : tracks
  LibraryEntry "0..*" --> "1" Game : of
  Member "1" *-- "0..*" Review : writes
  Review "0..*" --> "1" Game : about
  Review "1" *-- "0..*" Reply : answered by
  Member "1" --> "0..*" Reply : writes
  Member "0..*" --> "0..*" Review : finds helpful
  Member "0..*" --> "0..*" Member : follows
  Member "1" *-- "0..*" GameList : owns
  GameList "1" *-- "0..*" ListEntry : ranks
  ListEntry "0..*" --> "1" Game : of
  Member "1" *-- "0..*" Notification : receives
  Notification "0..*" --> "0..1" Member : caused by
  Notification "0..*" --> "0..1" Review : about
  Notification "0..*" --> "0..1" Reply : about
  Member "1" *-- "0..*" Activity : does
  Activity "0..*" --> "0..1" Game : about
  Activity "0..*" --> "0..1" GameList : about
  Activity "0..*" --> "0..1" Member : followed
  Member "0..1" *-- "0..*" Session : signed in with
  Member "1" *-- "0..*" Report : files
  Report "0..*" --> "0..1" Review : about
  Report "0..*" --> "0..1" Reply : about
  ModerationDecision "0..*" --> "0..1" Member : decided by
  ModerationDecision "0..*" --> "0..1" Member : about a post by
  ModerationDecision "0..*" --> "0..1" Game : posted on
  Member "1" *-- "0..30" SecurityEvent : has
  Member "1" *-- "0..1" PasswordReset : asks for
```

Rules the diagram cannot show:

- A member has at most one review per game, and at most four library entries marked as favourite.
- A member cannot follow themselves or mark their own review as helpful, and is never notified about their own actions.
- A list shows its games as ranks 1 … n in the order of `position`. A new game goes to the end; moving a game renumbers the whole list 0 … n−1 in one transaction, so two games never share a rank.
- A report is about exactly one review or one reply, and a member reports a post once. A moderator never decides on their own posts.
- A notification without an actor comes from Checkpoint itself: a moderator's decision or a security alert.
- A member has at most one reset link at a time, because asking for a new one deletes the old one, and using a link deletes it.
- A moderation decision outlives the accounts involved: its links to the moderator, the author and the game become empty instead of deleting the decision.
- A part has one owner (the filled diamond), but the database removes more than the owner's parts: deleting a member also deletes the replies and votes they gave, their follows and the notifications they caused, because every foreign key cascades.

## 2. Database (ER diagrams)

The 16 tables as created in `database/`, drawn in four parts so each stays readable; a table that belongs to another part is shown without its columns. Every table is `STRICT`, and every foreign key cascades on delete, so removing a member removes everything that depends on them; only the moderation log sets its keys to empty instead, so its decisions stay. The comments show the CHECK constraints.

### 2.1 Members, games, library and reviews

```mermaid
erDiagram
  users ||--o{ user_library : tracks
  games ||--o{ user_library : "is tracked in"
  users ||--o{ reviews : writes
  games ||--o{ reviews : receives
  reviews ||--o{ review_likes : "gets helpful votes"
  users ||--o{ review_likes : gives
  reviews ||--o{ review_comments : "is answered by"
  users ||--o{ review_comments : writes

  users {
    INTEGER id PK
    TEXT name "2 to 60 characters"
    TEXT email UK "compared without case"
    TEXT password_hash "bcrypt, cost 10"
    TEXT bio "at most 280"
    TEXT steam_id "at most 64"
    TEXT psn_id "at most 32"
    TEXT xbox_id "at most 32"
    INTEGER steam_visible "0 or 1"
    INTEGER psn_visible "0 or 1"
    INTEGER xbox_visible "0 or 1"
    TEXT preferred_platform "steam, playstation, xbox or empty"
    TEXT favorite_genres "at most 250"
    INTEGER profile_public "0 or 1"
    TEXT role "member or admin"
    TEXT created_at
  }
  games {
    INTEGER id PK
    TEXT slug UK
    TEXT title
    INTEGER release_year
    TEXT genre
    REAL rating "catalogue score"
    TEXT image
    TEXT description "at most 600"
    TEXT platforms "at most 100"
    TEXT tags "at most 200"
  }
  user_library {
    INTEGER user_id PK, FK
    INTEGER game_id PK, FK
    TEXT status "one of the four statuses"
    INTEGER is_favorite "0 or 1"
    TEXT added_at
    TEXT updated_at
  }
  reviews {
    INTEGER id PK
    INTEGER user_id FK "unique with game_id"
    INTEGER game_id FK
    INTEGER rating "1 to 5"
    TEXT review_text "3 to 800 characters"
    TEXT created_at
    TEXT updated_at
  }
  review_likes {
    INTEGER user_id PK, FK
    INTEGER review_id PK, FK
    TEXT created_at
  }
  review_comments {
    INTEGER id PK
    INTEGER review_id FK
    INTEGER user_id FK
    TEXT body "1 to 300 characters"
    TEXT created_at
  }
```

`user_library.status` is one of `want_to_play`, `playing`, `played` and `completed`.

### 2.2 Follows, lists and the activity feed

```mermaid
erDiagram
  users ||--o{ follows : "follows (follower_id)"
  users ||--o{ follows : "is followed (followed_id)"
  users ||--o{ game_lists : owns
  game_lists ||--o{ game_list_items : contains
  games ||--o{ game_list_items : "appears in"
  users ||--o{ activities : "does (user_id)"
  users |o--o{ activities : "is followed in (target_user_id)"
  games |o--o{ activities : "is mentioned in"
  game_lists |o--o{ activities : "is mentioned in"

  follows {
    INTEGER follower_id PK, FK
    INTEGER followed_id PK, FK "not the follower"
    TEXT created_at
  }
  game_lists {
    INTEGER id PK
    INTEGER user_id FK
    TEXT title "3 to 60 characters"
    TEXT description "at most 280"
    TEXT created_at
    TEXT updated_at
  }
  game_list_items {
    INTEGER list_id PK, FK
    INTEGER game_id PK, FK
    INTEGER position "order in the list"
    TEXT added_at
  }
  activities {
    INTEGER id PK
    INTEGER user_id FK
    TEXT type "one of six types"
    INTEGER game_id FK
    INTEGER target_user_id FK
    INTEGER list_id FK
    TEXT detail "at most 40"
    TEXT created_at
  }
```

`activities.type` is one of `library_add`, `status_change`, `review`, `follow`, `list_create` and `list_add`; only the columns that type needs are filled in.

### 2.3 Notifications and sessions

```mermaid
erDiagram
  users ||--o{ notifications : "receives (user_id)"
  users ||--o{ notifications : "causes (actor_id)"
  reviews |o--o{ notifications : "is about"
  review_comments |o--o{ notifications : "is about"
  games |o--o{ notifications : "is about"
  users |o--o{ sessions : "is signed in with"

  notifications {
    INTEGER id PK
    INTEGER user_id FK "unique with key"
    INTEGER actor_id FK "not the receiver, empty for Checkpoint"
    TEXT type "one of six types"
    TEXT key "at most 40, e.g. follow:7"
    INTEGER review_id FK
    INTEGER comment_id FK
    INTEGER game_id FK
    TEXT detail "at most 40, e.g. reply:spam"
    TEXT read_at "empty while unread"
    TEXT created_at
  }
  sessions {
    TEXT sid PK
    INTEGER user_id FK "empty for guests"
    TEXT data "JSON"
    INTEGER expires_at "milliseconds"
  }
```

`notifications.type` is one of `follow`, `review_like`, `review_comment`, `content_removed`, `report_resolved` and `security`. The last three have no actor; `game_id` and `detail` were added in 2.4 for them.

### 2.4 Reports, moderation and account security

```mermaid
erDiagram
  users ||--o{ reports : "files (reporter_id)"
  reviews |o--o{ reports : "is reported in"
  review_comments |o--o{ reports : "is reported in"
  users |o--o{ moderation_log : "decides (moderator_id)"
  users |o--o{ moderation_log : "wrote the post (author_id)"
  games |o--o{ moderation_log : "was posted on"
  users ||--o{ security_events : has
  users ||--o{ password_resets : "asks for"

  reports {
    INTEGER id PK
    INTEGER reporter_id FK
    INTEGER review_id FK "this or comment_id"
    INTEGER comment_id FK "this or review_id"
    TEXT reason "spam, abuse, spoilers, off_topic"
    TEXT note "at most 200"
    TEXT status "open or kept"
    TEXT created_at
    TEXT resolved_at "empty while open"
  }
  moderation_log {
    INTEGER id PK
    INTEGER moderator_id FK "empty when deleted"
    TEXT action "remove or keep a review or reply"
    INTEGER author_id FK "empty when deleted"
    INTEGER game_id FK
    TEXT reason "a report reason, empty when kept"
    TEXT content "copy of the text, at most 800"
    INTEGER report_count "0 or more"
    TEXT created_at
  }
  security_events {
    INTEGER id PK
    INTEGER user_id FK
    TEXT type "one of eight types"
    TEXT user_agent "at most 300"
    TEXT created_at
  }
  password_resets {
    INTEGER id PK
    INTEGER user_id FK
    TEXT token_hash UK "SHA-256, 64 characters"
    TEXT created_at
    TEXT expires_at
  }
```

`moderation_log.action` is one of `remove_review`, `remove_reply`, `keep_review` and `keep_reply`; `security_events.type` is one of the eight types in the domain model.

### 2.5 Review details and tier lists (3.8)

```mermaid
erDiagram
  reviews ||--o| review_details : "has (optional)"
  users ||--o{ tier_entries : ranks
  games ||--o{ tier_entries : "is ranked in"

  review_details {
    INTEGER review_id PK,FK
    INTEGER spoiler "0 or 1"
    INTEGER hours "0 to 9999, or empty"
    TEXT platform "pc, playstation, xbox, switch, mobile, other or empty"
    INTEGER gameplay "1 to 5, or empty"
    INTEGER story "1 to 5, or empty"
    INTEGER visuals "1 to 5, or empty"
    INTEGER audio "1 to 5, or empty"
    INTEGER value "1 to 5, or empty"
  }
  tier_entries {
    INTEGER user_id PK,FK
    INTEGER game_id PK,FK
    TEXT tier "s, a, b, c or d"
    INTEGER position "0 to 9999, order inside the tier"
    TEXT updated_at
  }
```

A review has at most one row of details, deleted with it. A member ranks a game once (the composite key); the 100-game limit of a tier list is in the code, because a CHECK constraint cannot count rows.

### 2.6 Integrity and indexes

The model keeps the rules in the database as well as in the code: the CHECK limits match the form validation, so a bug in a route still cannot store a 6-star rating or a member following themselves. Two limits are only in the code because a CHECK constraint cannot count rows or list items: at most five favourite genres and at most four favourite games.

Every foreign key that points at a member, a review, a reply or a list is either the first column of its table's primary key or has its own index (for example `notifications (actor_id)`, `review_comments (user_id)`, `activities (list_id)`), so deleting a member never scans whole tables. Games are never deleted, so their keys need no extra index. Other indexes follow the sort orders the pages use (`activities (created_at DESC, id DESC)`, `notifications (user_id, created_at DESC, id DESC)`, `reviews (game_id, updated_at DESC)`, `security_events (user_id, id DESC)`), and partial indexes cover only the rows a query reads (unread notifications, signed-in sessions, the reports of one kind of post).

Two rules of the reports table needed more than a column constraint. A report must point at exactly one post: `CHECK ((review_id IS NULL) <> (comment_id IS NULL))`. And a member may report a post once, but `UNIQUE (reporter_id, review_id, comment_id)` would not enforce that, because SQLite, like the SQL standard, treats NULLs as different from each other; so two partial unique indexes do it, one `ON reports (reporter_id, review_id) WHERE review_id IS NOT NULL` and one for replies. The insert names the same index in `ON CONFLICT … DO NOTHING`, so a second report is ignored without an error.

## 3. Components and modules

How the code is split (MVC plus a service layer). Arrows mean "calls". Only `database/` talks to SQLite. Four services read from the models; the other nineteen modules in `lib/` never touch the database, so their tests use plain objects. `test/unit/architecture.test.js` fails when a require breaks these arrows.

```mermaid
flowchart TB
  subgraph Browser
    HTML[Server-rendered pages]
    JS[public/js/main.js<br/>progressive enhancement]
  end

  subgraph Controllers[routes/ · 13 routers]
    Rauth[auth · password-reset · account · profile]
    Rgames[home · games · library]
    Rcomm[community · moderation · notifications]
    Rdisc[discover · api · dev]
  end

  subgraph Services[lib/ · 23 modules]
    Sdata[recommendations · compare<br/>member-page · player-stats]
    Spure[Pure functions<br/>recommender · achievements · radar<br/>wrapped · members · activity · moderation<br/>notifications · security-activity<br/>devices · account-export]
    Sweb[Request, view and email helpers<br/>auth · security · mailer · assets · text<br/>view-helpers · trailers · placeholder-cover]
  end

  subgraph Models[database/]
    Mcore[database.js<br/>users · games · library · reviews]
    Mcomm[community.js<br/>follows · votes · replies · lists · activity]
    Mnote[notifications.js]
    Mmod[moderation.js<br/>reports · moderation log]
    Msec[security.js<br/>security events · reset links]
    Macc[account.js]
    Msess[session-store.js]
  end

  DB[(SQLite<br/>data/checkpoint.db)]

  HTML --> Controllers
  JS -->|fetch, Accept: application/json| Controllers
  Controllers --> Services
  Controllers --> Models
  Sdata --> Spure
  Sdata --> Models
  Models --> DB
```

## 4. Sequence diagrams

### 4.1 Log in with "Keep me signed in" (UC-04)

```mermaid
sequenceDiagram
  autonumber
  actor P as Player
  participant M as app.js
  participant A as routes/auth.js
  participant L as Login limiter
  participant U as database.js
  participant S as Session store

  P->>M: POST /login<br/>email, password, remember=on
  M->>M: Headers, body, session,<br/>same-origin check
  M->>A: Route the request
  A->>L: retryAfterSeconds(IP and email)
  alt Five failures in 15 minutes
    A-->>P: 429 with Retry-After
  else Not locked
    A->>U: findUserByEmail(email)
    A->>A: passwordMatches(password,<br/>hash or dummy hash)
    alt Unknown email or wrong password
      A->>L: recordFailure
      A-->>P: 401 "The email or<br/>password is incorrect."
    else Correct
      A->>L: reset
      A->>S: New session ID,<br/>cookie for 30 days
      A->>S: Save member, browser,<br/>"Welcome back" notice
      A-->>P: 302 back to the page they<br/>came from, Set-Cookie
    end
  end
```

An unknown email is still checked against a dummy bcrypt hash, so a wrong email takes as long as a wrong password and the response time does not reveal who has an account. "The page they came from" is the `next` value of the login link, else the page that asked for a login, else the home page.

### 4.2 Reply to a review and notify its author (UC-07, UC-12)

```mermaid
sequenceDiagram
  autonumber
  actor M as Member
  participant C as routes/community.js
  participant D as community.js
  participant N as notifications.js
  participant H as app.js
  participant I as routes/notifications.js
  actor R as Review author

  M->>C: POST /reviews/42/comments
  C->>D: findReview(42)
  C->>C: Check 1 to 300 characters
  C->>D: addReviewComment
  D-->>C: Reply 31
  C->>N: notify(author, member,<br/>key "comment:31")
  Note over N: One row per receiver and key.<br/>Nothing is stored when the<br/>member answers themselves.
  C-->>M: 302 to the reply,<br/>"Your reply was posted."
  R->>H: Opens any page
  H->>N: countUnreadNotifications
  H-->>R: The bell shows 1
  R->>I: GET /notifications
  I->>N: List, then mark as read
  I-->>R: Inbox grouped by day,<br/>with the reply quoted
```

The key makes a notification unique per receiver and action, and `INSERT … ON CONFLICT (user_id, key) DO UPDATE` keeps it that way even if two identical requests arrive at once. Undoing an action withdraws its notification: unfollowing deletes `follow:<member>`, removing a helpful vote deletes `like:<review>:<member>`, and deleting a reply deletes its row through the `comment_id` foreign key.

### 4.3 Move a card on the library board (UC-05)

The same form works with and without JavaScript; the script only asks for JSON instead of a redirect.

```mermaid
sequenceDiagram
  autonumber
  actor M as Member
  participant J as main.js
  participant L as routes/library.js
  participant D as database

  M->>J: Drops a card on "Playing"
  J->>J: Moves the card and<br/>updates the counters
  J->>L: POST /library/:slug/update<br/>status=playing<br/>Accept: application/json
  L->>D: updateLibraryGame,<br/>recordActivity
  alt Saved
    L-->>J: 200 {ok, message, status,<br/>statusLabel, isFavorite}
    J-->>M: Toast: "… is now<br/>marked as Playing."
  else Refused
    L-->>J: 400, 401, 404 or 409<br/>{ok: false, message}
    J-->>M: Card goes back,<br/>toast with the reason
  end
```

The refusals are 400 for an unknown status, 401 when the session has ended, 404 when the game is not in the library and 409 for a fifth favourite. The JSON answer also carries `slug` and `statusClass` for the card's colour. Without JavaScript, the "More actions" menu on each card posts the same form and the server answers 302 with a notice (Post/Redirect/Get).

### 4.4 Change the password (UC-15)

```mermaid
sequenceDiagram
  autonumber
  actor M as Member
  participant A as routes/account.js
  participant L as Password limiter
  participant U as lib/auth.js
  participant D as account.js
  participant S as session-store.js

  M->>A: POST /account/password
  A->>L: retryAfterSeconds("account:id")
  alt Five wrong passwords in 15 minutes
    A-->>M: 429 with Retry-After
  else Not locked
    A->>D: findPasswordHash
    A->>U: passwordMatches(current, hash)
    alt Wrong current password
      A->>L: recordFailure
      A-->>M: 422 "Your current password<br/>is not correct."
    else Right
      A->>U: passwordErrors(new, confirm)
      A->>U: passwordMatches(new, hash)
      alt Breaks the rules, not confirmed or unchanged
        A-->>M: 422 with every problem
      else Valid
        A->>U: hashPassword(new)
        A->>D: updatePasswordHash
        A->>S: destroyOtherSessions
        A->>U: signIn: new session ID,<br/>same lifetime
        A-->>M: 302 /account, "Password changed.<br/>2 other devices signed out."
      end
    end
  end
```

### 4.5 Reset a forgotten password (UC-17)

```mermaid
sequenceDiagram
  autonumber
  actor G as Guest
  participant R as routes/password-reset.js
  participant L as Reset limiters
  participant D as database/security.js
  participant E as lib/mailer.js
  participant A as database/account.js
  participant S as session-store.js

  G->>R: POST /forgot-password<br/>email
  R->>L: retryAfterSeconds(email, visitor)
  alt Three requests for the address or<br/>twenty from the visitor in 15 minutes
    R-->>G: 429 with Retry-After
  else Within the limits
    R->>L: recordFailure(email, visitor)
    opt An account uses the address
      R->>R: createResetToken():<br/>32 random bytes and their SHA-256
      R->>D: createPasswordReset(member, hash, 30)<br/>deletes older and expired links
      R->>E: sendMail(PUBLIC_URL +<br/>/reset-password/token)
      R->>D: recordSecurityEvent(reset_requested)
    end
    R-->>G: 302 /forgot-password/sent,<br/>the same for every address
  end
  G->>R: GET /reset-password/token
  R->>D: findValidPasswordReset(hash)
  R-->>G: 200 form, or 404 "This link no longer works",<br/>never cached, no Referer
  G->>R: POST /reset-password/token<br/>password, confirmPassword
  R->>R: passwordErrors, then hashPassword
  R->>D: consumePasswordReset(hash):<br/>DELETE … RETURNING user_id
  alt The link was used meanwhile
    R-->>G: 404 "This link no longer works"
  else Used now
    R->>A: updatePasswordHash
    R->>S: destroyAllSessions(member)
    R->>D: recordSecurityEvent(password_reset)
    R->>E: sendMail("Your password was changed")
    R-->>G: 302 /login with the address filled in
  end
```

The database only holds the token's SHA-256 hash, so a copy of it cannot be used to reset anyone's password. A slow hash such as bcrypt is not needed here: bcrypt protects short passwords that people choose, while a 256-bit random token cannot be guessed. Using the link up is one statement that runs before the password changes, so two requests with the same link cannot both succeed, even when the second arrives while bcrypt is still hashing the first password.

## 5. State diagrams

### 5.1 A game in a member's library

```mermaid
stateDiagram-v2
  state "Not in library" as NotSaved
  state "In library" as InLibrary {
    state "Status" as StatusRegion {
      state "Want to Play" as Want
      [*] --> Want
      Want --> Playing: start
      Playing --> Played: stop
      Playing --> Completed: finish
      Played --> Playing: pick up again
      Completed --> Playing: replay
    }
    --
    state "Favourite" as FavouriteRegion {
      state "Not a favourite" as Plain
      state "Favourite" as Fav
      [*] --> Plain
      Plain --> Fav: heart [fewer than 4 favourites]
      Fav --> Plain: heart again
    }
  }

  [*] --> NotSaved
  NotSaved --> InLibrary: save (Want to Play unless another status is chosen)
  InLibrary --> NotSaved: remove
```

The board lets a member drag a card from any column to any other, so every status can follow every other one; the arrows show the usual path. Each change of status is written to the activity feed.

### 5.2 A sign-in session

```mermaid
stateDiagram-v2
  state "Signed in" as SignedIn
  state "Ended" as Ended

  [*] --> Guest
  Guest --> SignedIn: log in or sign up / new session ID
  SignedIn --> SignedIn: any visit / expiry moved forward
  SignedIn --> SignedIn: password changed here / new session ID
  SignedIn --> Ended: log out
  SignedIn --> Ended: no visit for 1 day (30 with "Keep me signed in")
  SignedIn --> Ended: signed out from another device
  SignedIn --> Ended: password changed on another device
  SignedIn --> Ended: password reset by email
  SignedIn --> Ended: account deleted
  Ended --> Guest: next visit
```

Sessions are rows in the `sessions` table, so a server restart is not a transition: the member stays signed in. A session that ends is deleted at once; one that runs out is deleted the next time it is read, or by a clean-up that runs at most once an hour when a session is saved.

### 5.3 A notification

```mermaid
stateDiagram-v2
  [*] --> Unread: someone follows, votes or replies, a moderator decides, or sign-ins are paused
  Unread --> Read: the receiver opens the inbox
  Unread --> [*]: undone, or review or member deleted
  Read --> [*]: undone, or review or member deleted
```

"Undone" means unfollowing, removing the helpful vote or deleting the reply. Doing the action again later creates a new, unread notification. A lockout alert has one key per member (`security:locked`), so a second lockout makes the same notification unread again instead of adding another.

### 5.4 A report

```mermaid
stateDiagram-v2
  [*] --> Open: a member reports a review or reply
  Open --> Kept: a moderator keeps the post
  Open --> [*]: a moderator removes the post
  Open --> [*]: the author deletes the post
  Kept --> [*]: the post is deleted later
  Open --> [*]: the reporter deletes their account
  Kept --> [*]: the reporter deletes their account
```

A removed post takes its reports with it (the foreign keys cascade), and the moderation log keeps the decision. A kept report stays, so the same member cannot report the post again; if someone else reports it, the queue shows that it was kept before.

### 5.5 A password reset link

```mermaid
stateDiagram-v2
  [*] --> Waiting: requested for an address with an account
  Waiting --> Used: new password saved / every session ends
  Waiting --> Replaced: a newer link is requested
  Waiting --> Cancelled: password changed on the account page
  Waiting --> Expired: 30 minutes pass
  Used --> [*]
  Replaced --> [*]
  Cancelled --> [*]
  Expired --> [*]
```

Only a waiting link has a row in `password_resets`: using, replacing or cancelling a link deletes it, and expired rows are deleted the next time anyone asks for a link. Every state but *Waiting* shows the same page, "This link no longer works", so it does not tell anyone why.

## 6. Activity diagrams

Drawn as flowcharts: rectangles are actions, diamonds are decisions, and rounded boxes are where the flow starts and ends.

### 6.1 Delete the account (UC-16)

The password and the confirmation box are both checked, so one answer lists every problem at once.

```mermaid
flowchart TD
  start([Member presses Delete my account]) --> confirm{With JavaScript, the browser<br/>asks: delete for good?}
  confirm -- Cancel --> stop([Nothing is sent])
  confirm -- OK --> post[POST /account/delete]
  post --> box{Confirmation box<br/>ticked?}
  box -- No --> boxError[Note the problem: tick the box] --> limit
  box -- Yes --> limit{Five wrong passwords<br/>in the last 15 minutes?}
  limit -- Yes --> e429([429: account page with the waiting time])
  limit -- No --> pass{Password correct?}
  pass -- No --> fail[Count the failure] --> e422([422: account page listing every problem])
  pass -- Yes --> any{Any problem noted?}
  any -- Yes --> e422
  any -- No --> del[DELETE FROM users WHERE id = member]
  del --> cascade[Foreign keys remove the library, reviews with their votes and replies,<br/>the member's own votes and replies, follows, lists, activity,<br/>notifications and sessions in the same statement]
  cascade --> regen[Start a fresh guest session in this browser]
  regen --> home([Home page: Your account and everything in it were deleted. Goodbye, Lina.])
```

### 6.2 Recommend games (FR-21)

```mermaid
flowchart TD
  start([GET /for-you]) --> load[Load the catalogue, the member's library,<br/>star ratings, favourite genres and preferred platform]
  load --> vectors[Turn every game into a feature vector: genre, genre words,<br/>tags, description keywords weighted by TF-IDF, platforms, era]
  vectors --> profile[Taste profile = sum of known games' vectors, each weighted by<br/>status, favourite and stars, plus favourite genres and platform]
  profile --> empty{Any positive<br/>taste signal?}
  empty -- No --> cold[Cold start: best-rated games first,<br/>reason: Popular with Checkpoint players]
  empty -- Yes --> score[For each game not saved or rated yet:<br/>score = 0.82 × cosine similarity + 0.18 × rating ÷ 5]
  score --> explain{Strongest link to a known game<br/>has similarity of at least 0.4?}
  explain -- Yes --> because[Reason: Because you completed Elden Ring]
  explain -- No --> traits[Reason: favourite genre, else shared traits,<br/>else similar themes, else platforms]
  because --> sort["Sort by score; match % = 100 × (1 − (1 − score)²)"]
  traits --> sort
  cold --> render([Render picks, match rings, reasons and taste DNA])
  sort --> render
```

The weights: Completed 1.0, Playing 0.8, Played 0.7, Want to Play 0.35; a favourite adds 0.6; stars add (stars − 3) ÷ 2 × 1.2, so a one-star rating pushes the profile away from that game. The rating in the score is the member average, or the catalogue score while nobody has rated the game. The match percentage is 100 × (1 − (1 − score)²): a curve that never changes the order, it only makes the numbers easier to read.

### 6.3 Decide on a reported post (UC-19)

```mermaid
flowchart TD
  start([Moderator opens the queue]) --> role{Administrator role<br/>in the database?}
  role -- No --> e403([403 for members; guests go to the login page])
  role -- Yes --> card[Read the card: the post, how many reporters chose each rule,<br/>their notes and earlier decisions]
  card --> own{The moderator's<br/>own post?}
  own -- Yes --> other([No buttons: another moderator decides])
  own -- No --> breaks{Does the post<br/>break a rule?}
  breaks -- No --> keep[Press Keep it]
  breaks -- Yes --> rule[Choose the rule, press Remove]
  rule --> chosen{Rule chosen?}
  chosen -- No --> ask([Notice: choose the rule the post breaks])
  chosen -- Yes --> open
  keep --> open{In one transaction:<br/>reports still open?}
  open -- No --> late([Notice: another moderator already decided])
  open -- Yes --> log[Write the decision to moderation_log with<br/>a copy of the text and the number of reports]
  log --> which{Remove or keep?}
  which -- Remove --> del[Delete the post; its reports, votes,<br/>replies and notifications go with it]
  del --> author[Tell the author which rule the post broke]
  author --> tell
  which -- Keep --> kept[Mark the open reports kept]
  kept --> tell[Tell every reporter the decision]
  tell --> done([Back to the queue with a notice])
```

The check for open reports and the decision run in one transaction, so when two moderators press a button for the same post at once, only the first decision counts; the second moderator is told and nothing is written twice. The author of a kept post is never told, so they never learn that it was reported.

## 7. Deployment diagram

Mermaid has no UML deployment diagram, so the nodes are drawn as nested boxes: a device or server around the execution environment and the artifacts it holds.

```mermaid
flowchart LR
  subgraph Device[Player's device]
    Browser[Web browser<br/>HTML, CSS, main.js]
  end

  subgraph Host[Server: any machine with Node.js 24]
    Proxy[Reverse proxy, optional<br/>provides HTTPS]
    subgraph Node[Node.js process]
      Express[Express 5 app<br/>app.js]
    end
    Files[public/<br/>CSS, JS, fonts, covers, WebP thumbnails]
    SQLite[(data/checkpoint.db<br/>SQLite in WAL mode)]
  end

  YouTube[youtube-nocookie.com<br/>trailers only]
  Monitor[Uptime monitor or<br/>load balancer]
  Mail[Mail service<br/>not connected yet]

  Browser -- HTTPS --> Proxy
  Proxy -- "HTTP, X-Forwarded-*" --> Express
  Browser -. "HTTP :3000 on your own computer" .-> Express
  Express --> Files
  Express --> SQLite
  Browser -. trailer iframe, loaded on play .-> YouTube
  Monitor -- "GET /health" --> Proxy
  Express -. "deliver() in lib/mailer.js" .-> Mail
```

One process and one database file: no database server, no build step and no CDN. On your own computer the browser talks to the app directly on port 3000. On a server, a reverse proxy usually provides HTTPS; with `TRUST_PROXY=1` the app reads the visitor's protocol and address from the proxy's headers, so the `Secure` session cookie works and the login limiter counts visitors (see [ARCHITECTURE.md](ARCHITECTURE.md#sessions-and-sign-in)). Static files are compressed with gzip; stylesheets, the script and fonts are cached for a year (their URLs carry a content version), and images for a day.

A monitor or load balancer calls `GET /health`, which answers `503` when the database stops answering. When the host stops or replaces the process, it sends `SIGTERM`; Checkpoint finishes the requests it is answering and closes the database first. Email is the one connection that is not made yet: `deliver()` in `lib/mailer.js` keeps messages in the development mailbox, and a deployment replaces that one function with a call to a mail service.

Continuous integration is not part of the running system: GitHub Actions starts a fresh Ubuntu machine with Node.js 24 for every push and pull request and runs the same npm scripts there (`.github/workflows/ci.yml`).

## 8. Design patterns

| Pattern | Where | Why |
| --- | --- | --- |
| Model–View–Controller | `database/`, `views/`, `routes/` | Each layer has one job, so SQL, HTML and request handling never mix. |
| Chain of responsibility (middleware) | `app.js`: headers → compression → health check → defaults → body parser → static files → session → member and role → same-origin check → routers → 404 → error handler | Cross-cutting rules are written once and run in a fixed order for every request. |
| Guard (role-based access control) | `requireLogin` and `requireAdmin` in `lib/auth.js`, mounted on the routes they protect | Access rules sit in one place each and read the role from the database, never from the session. |
| Table data gateway | Every module in `database/` prepares its SQL statements once and exposes plain functions | One place per table for SQL; controllers never build queries. |
| Adapter | `SqliteSessionStore` implements express-session's `Store` interface on top of SQLite | Sessions survive restarts without changing any code that uses `req.session`. |
| Functional core, imperative shell | `lib/recommender.js` (pure) and `lib/recommendations.js` (loads the data) | The maths can be unit tested with plain objects and explained step by step. |
| Template view | EJS templates and partials (`views/partials/`) | Shared pieces such as the header, game card and activity item are written once. |
| Post/Redirect/Get | A successful form post answers with a redirect and a one-time notice; a form with problems is shown again with what was typed | Reloading a page never sends a form twice. |
| Content negotiation and progressive enhancement | `wantsJson` in `lib/auth.js`; `postForm` in `public/js/main.js` | One endpoint serves both the plain form and the background request, so every feature works without JavaScript. |
| Idempotent keyed upsert | Notifications are unique on `(user_id, key)`; undoing an action deletes its row | One notification per action and receiver, so following and unfollowing again and again never floods the inbox. |
| Unit of work (transaction) | `transaction()` in `database/database.js`, used by `moveGameInList`, `removeContent`, `keepContent` and `createPasswordReset` | Renumbering a list, a moderation decision and replacing a reset link happen completely or not at all; a transaction inside another one becomes part of it. |
| Gateway | `lib/mailer.js`: every email goes through `sendMail()` and one `deliver()` function | The code that writes emails does not know how they are sent, so connecting a mail service changes one function. |
| Table-driven methods | `SENTENCES` in `lib/activity.js`, `SECURITY_EVENTS` in `lib/security-activity.js`, `REPORT_REASONS` in `lib/moderation.js` | A table of small functions or labels instead of a long `if` chain keeps each function under the complexity limit, and `test/unit/consistency.test.js` checks that every value the database allows has an entry. |

## 9. Design decisions

| Decision | Alternatives considered | Reason |
| --- | --- | --- |
| Server-rendered pages with EJS | A single-page app (React, Vue) | Works without JavaScript, no build step, simpler to test with plain HTTP requests; the script adds speed where it matters (board, search, reordering). |
| SQLite through `node:sqlite` | MySQL or PostgreSQL | No server to install; the whole database is one file; STRICT tables and CHECK constraints still enforce the rules. |
| Content-based recommendations | Collaborative filtering, an external AI API | Works with 60 games and a handful of members, needs no training, and every pick can be explained. |
| Sessions in SQLite | The default memory store, Redis | Survive restarts, allow listing and signing out devices, and need no extra service. |
| Same-origin check instead of CSRF tokens | Synchronizer tokens in every form | Browsers send `Sec-Fetch-Site` and `Origin` with every form post and another site cannot forge them; together with `SameSite=Lax` cookies this blocks cross-site posts without a hidden token in every form. |
| Notifications written when the action happens | Computing them when the inbox is opened | Reading the inbox and the unread count is one indexed query; undoing an action deletes one row. |
| Own design system | Bootstrap from a CDN | Works offline, one set of tokens for every page, and no unused CSS. |
| Versioned JSON export (`checkpoint-account-export/3` since 3.8) | CSV files | One file holds nested data (lists with their games), and the version tells a reader which fields to expect: version 2 added the security activity, reports and moderation, version 3 the review details. |
| Proxy headers trusted only with `TRUST_PROXY=1` | Always trusting `X-Forwarded-*` | Behind an HTTPS proxy the app must read the visitor's protocol and address from the proxy, but without a proxy anyone could send those headers to get around the login limiter; an explicit setting keeps the safe default. |
| Node's built-in watch mode for `npm run dev` | nodemon | One development dependency and 22 packages fewer, and no known vulnerabilities in the development tools. |
| Reset tokens stored as SHA-256 hashes | Storing the token itself; hashing it with bcrypt | A copy of the database cannot reset passwords. A fast hash is enough because the token is 256 random bits, not a password a person chose. |
| Reset links built from `PUBLIC_URL` | The request's `Host` header | With the `Host` header, an attacker could ask for a reset of someone else's account with their own site as the host, and the real email would link to the attacker (host header injection). |
| Moderator role in `users.role`, granted from the command line | A page where administrators grant roles; a separate table of administrators | No web page, and so no stolen session, can hand out the role. Reading it on every request makes `npm run admin -- revoke` work at once. |
| Removing a reported post for real, with a copy in the log | Hiding it with a flag (soft delete) | Every query that shows posts stays simple, with no "and not hidden" in each of them, and the log keeps the evidence of what was removed. The copy is forgotten when its author deletes their account. |
| Two partial unique indexes for "one report per member and post" | A separate table per kind of post; a composite `UNIQUE` | SQLite treats NULLs as different from each other in `UNIQUE`, so the composite key would allow duplicates; one table keeps the queue a single query. |
| Security events without IP addresses | Storing the IP address with each event | The browser and the time are enough for members to recognise their own sign-ins, and an IP address is personal data Checkpoint does not need. |
| An in-memory development mailbox | An outbox table; sending real email over SMTP | Trying or testing the reset needs no mail account, the emails never reach the database, and in production the mailbox does not exist. |
| `PRAGMA synchronous = NORMAL` | `FULL`, SQLite's default | The SQLite documentation calls `NORMAL` a good choice for most applications in WAL mode: the database cannot be corrupted, and only a power loss or an operating system crash can undo the last commits. Commits no longer wait for the disk. |
| A session's expiry written at most once a minute | Writing it on every request (2.3) | Profiling under load showed that this write took 15.4% of the server's busy CPU time in 2.3. A minute is invisible in a lifetime of a day or 30 days. |
| A cyclomatic complexity limit of 15 | ESLint's default of 20, or no limit | Structured Testing (NIST SP 500-235) recommends 10 and reports that limits up to 15 have been used successfully. 15 keeps a route handler with its checks in one piece, and it refused the six functions that had grown to 20–29. |
