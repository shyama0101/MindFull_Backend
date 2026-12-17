# MindShift Backend — Implementation Documentation

## 1. Overview

**MindShift Backend** (`mindshift-backend`, v1.0.0) is a Node.js + Express + MongoDB (Mongoose) REST API for the **MindShift** Cognitive Behavioral Therapy (CBT) self-reflection platform. It provides JWT-authenticated user management, daily mood check-ins, CBT exercise logging (thought records, gratitude entries, cognitive distortion checks), dashboard analytics, unified searchable history, and random affirmations.

### Tech Stack & Dependencies

Defined in [package.json](package.json) (requires Node.js `>=18`):

| Package | Version | Purpose |
|---|---|---|
| `express` | `^4.19.2` | HTTP routing and JSON middleware |
| `mongoose` | `^8.5.0` | MongoDB ODM, schemas, validation, and indexes |
| `bcryptjs` | `^2.4.3` | Password hashing (cost factor `12`) and verification |
| `jsonwebtoken` | `^9.0.2` | Signing and verifying Bearer JWTs |
| `helmet` | `^7.1.0` | Security-related HTTP response headers |
| `cors` | `^2.8.5` | Cross-Origin Resource Sharing configuration |
| `express-rate-limit` | `^7.4.0` | Rate limiting on auth `register` and `login` endpoints |
| `dotenv` | `^16.4.5` | Loads environment variables from `.env` |

### NPM Scripts

- `npm start` — Runs `node server.js`
- `npm run dev` — Runs `node --watch server.js` (Node built-in file watcher)

---

## 2. Project Structure

```text
mindshift-backend/
├── config/
│   └── db.js                   # MongoDB connection helper
├── controllers/
│   ├── authController.js       # Registration, login, profile, password change
│   ├── crudFactory.js          # Reusable create/list/remove controller factory
│   ├── moodController.js       # Mood check-in create/list/remove with 1-per-day logic
│   └── statsController.js      # Dashboard metrics and unified history feed
├── data/
│   └── affirmations.json       # Static array of 8 affirmation strings
├── middleware/
│   ├── auth.js                 # JWT verification & user hydration middleware
│   └── errorHandler.js         # 404 handler and centralized Express error mapper
├── models/
│   ├── DistortionEntry.js      # Cognitive distortion check schema & enum
│   ├── GratitudeEntry.js       # 3-item gratitude journal schema
│   ├── MoodEntry.js            # Daily mood entry schema, enum, & unique daily index
│   ├── ThoughtRecord.js        # CBT thought record schema
│   └── User.js                 # User account schema
├── routes/
│   ├── auth.js                 # /api/auth/* routes + rate limiter
│   ├── exercises.js            # Routers for /api/thoughts, /api/gratitude, /api/distortions
│   ├── misc.js                 # /api/affirmations/random, /api/stats/dashboard, /api/history
│   └── moods.js                # /api/moods/* routes
├── .env.example                # Environment variable template
├── .gitignore                  # Ignores node_modules and .env
├── package.json                # Project metadata and dependencies
├── README.md                   # Quick setup and endpoint summary
└── server.js                   # Application entrypoint and middleware/route wiring
```

---

## 3. Configuration & Startup Flow

### Environment Variables

Reference template in [.env.example](.env.example):

| Variable | Default / Requirement | Description |
|---|---|---|
| `PORT` | `5000` (fallback in `server.js`) | HTTP server listening port |
| `MONGO_URI` | Required by `config/db.js` | MongoDB connection string (throws if missing) |
| `JWT_SECRET` | **Required at startup** | Secret key for signing/verifying JWTs (`server.js` exits with code `1` if unset) |
| `JWT_EXPIRES_IN` | `"7d"` (fallback in `authController.js`) | Token expiration passed to `jwt.sign` |
| `CLIENT_ORIGIN` | `true` (reflects request origin if unset) | Comma-separated list of allowed CORS origins (trailing slashes trimmed) |

### Application Boot Sequence (`server.js`)

1. Loads environment variables via `require("dotenv").config()`.
2. Validates `process.env.JWT_SECRET`; logs an error and calls `process.exit(1)` if missing.
3. Parses `process.env.CLIENT_ORIGIN` into an array of trimmed origins (stripping trailing slashes).
4. Initializes Express with global middleware:
   - `helmet()`
   - `cors({ origin: allowedOrigins.length ? allowedOrigins : true })`
   - `express.json({ limit: "100kb" })`
4. Registers routes:
   - `GET /api/health` -> returns `{ status: "ok" }`
   - `/api/auth` -> [routes/auth.js](routes/auth.js)
   - `/api/moods` -> [routes/moods.js](routes/moods.js)
   - `/api/thoughts` -> `exercises.thoughts` from [routes/exercises.js](routes/exercises.js)
   - `/api/gratitude` -> `exercises.gratitude` from [routes/exercises.js](routes/exercises.js)
   - `/api/distortions` -> `exercises.distortions` from [routes/exercises.js](routes/exercises.js)
   - `/api` -> [routes/misc.js](routes/misc.js)
5. Registers terminal middleware:
   - `notFound` (unmatched routes -> `404`)
   - `errorHandler` (centralized error formatting)
6. Connects to MongoDB via `connectDB()` ([config/db.js](config/db.js)) and starts listening on `PORT`. If DB connection fails, logs the error and exits with code `1`.

---

## 4. Middleware

### Authentication (`middleware/auth.js`)

Protects private routes by validating Bearer JWTs:

1. Reads `req.headers.authorization` and extracts the token after `"Bearer "`.
2. Returns `401` (`"Authentication required"`) if no token is present.
3. Verifies the token with `jwt.verify(token, process.env.JWT_SECRET)`.
4. Queries `User.findById(payload.id)` to confirm the user still exists; returns `401` (`"User no longer exists"`) if not found.
5. Attaches the Mongoose user document to `req.user` and calls `next()`.
6. Catches verification/lookup errors and returns `401` (`"Invalid or expired token"`).

### Error Handling (`middleware/errorHandler.js`)

- **`notFound(req, res)`**: Returns HTTP `404` with `{ message: "Route not found: <METHOD> <originalUrl>" }`.
- **`errorHandler(err, req, res, next)`**: Translates common Mongoose/MongoDB errors into structured HTTP responses:
  - `err.name === "ValidationError"` -> `400` with comma-joined Mongoose validation error messages.
  - `err.code === 11000` -> `409` with `{ message: "Duplicate entry" }`.
  - `err.name === "CastError"` -> `400` with `{ message: "Invalid id" }`.
  - Any other error -> logs `err` to `console.error` and returns `500` with `{ message: "Something went wrong on the server" }`.

---

## 5. Data Models (Mongoose Schemas)

All models enable `{ timestamps: true }` (automatically managing `createdAt` and `updatedAt`), and all entry models store an indexed `user` reference (`ObjectId`, `ref: "User"`, `required: true`).

### `User` (`models/User.js`)

| Field | Type | Constraints |
|---|---|---|
| `name` | `String` | `required: true`, `trim: true`, `maxlength: 80` |
| `email` | `String` | `required: true`, `unique: true`, `lowercase: true`, `trim: true` |
| `password` | `String` | `required: true`, `select: false` (excluded from queries unless `.select("+password")`) |

### `MoodEntry` (`models/MoodEntry.js`)

Allowed `MOODS` enum (exported as `MoodEntry.MOODS`):
`["Happy", "Calm", "Neutral", "Sad", "Angry", "Anxious", "Tired"]`

| Field | Type | Constraints |
|---|---|---|
| `user` | `ObjectId` | `ref: "User"`, `required: true`, `index: true` |
| `dateKey` | `String` | `required: true`, `match: /^\d{4}-\d{2}-\d{2}$/` (`YYYY-MM-DD`) |
| `mood` | `String` | `required: true`, `enum: MOODS` |
| `rating` | `Number` | `required: true`, `min: 1`, `max: 5` |
| `stress` | `String` | `required: true`, `enum: ["Low", "Medium", "High"]` |
| `note` | `String` | `default: ""`, `maxlength: 1000` |

**Index:** Compound unique index `{ user: 1, dateKey: 1 }` enforcing at most one mood check-in per user per day.

### `ThoughtRecord` (`models/ThoughtRecord.js`)

| Field | Type | Constraints |
|---|---|---|
| `user` | `ObjectId` | `ref: "User"`, `required: true`, `index: true` |
| `situation` | `String` | `required: true`, `maxlength: 1500` |
| `thought` | `String` | `required: true`, `maxlength: 1500` |
| `emotion` | `String` | `default: ""`, `maxlength: 200` |
| `evidenceFor` | `String` | `default: ""`, `maxlength: 1500` |
| `evidenceAgainst` | `String` | `default: ""`, `maxlength: 1500` |
| `balanced` | `String` | `required: true`, `maxlength: 1500` |
| `action` | `String` | `default: ""`, `maxlength: 1500` |

### `GratitudeEntry` (`models/GratitudeEntry.js`)

| Field | Type | Constraints |
|---|---|---|
| `user` | `ObjectId` | `ref: "User"`, `required: true`, `index: true` |
| `items` | `[String]` | Custom validator: `v.length === 3` (`"Exactly three grateful items are required"`) |
| `win` | `String` | `required: true`, `maxlength: 1000` |
| `intention` | `String` | `required: true`, `maxlength: 1000` |

### `DistortionEntry` (`models/DistortionEntry.js`)

Allowed `PATTERNS` enum (exported as `DistortionEntry.PATTERNS`):
`["All-or-Nothing Thinking", "Overgeneralization", "Catastrophizing", "Mind Reading", "Personalization", "Emotional Reasoning", "Fortune Telling"]`

| Field | Type | Constraints |
|---|---|---|
| `user` | `ObjectId` | `ref: "User"`, `required: true`, `index: true` |
| `pattern` | `String` | `required: true`, `enum: PATTERNS` |
| `ownAlt` | `String` | `default: ""`, `maxlength: 1500` |

---

## 6. Controllers & Business Logic

### Authentication (`controllers/authController.js`)

- **`register`**: Trims `name`, lowercases/trims `email`, validates non-empty `name`, email format (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`), and `password.length >= 6`. Checks for existing email (`409` if taken), hashes password with `bcrypt.hash(password, 12)`, creates the user, and returns `201` with `{ token, user: { id, name, email } }`.
- **`login`**: Finds user by normalized `email` with `.select("+password")`, compares password with `bcrypt.compare`, returns `401` on mismatch, or `200` with `{ token, user: { id, name, email } }`.
- **`me`**: Returns `{ user: { id, name, email } }` from `req.user`.
- **`changePassword`**: Validates `newPassword` length (`>= 6`), reloads `req.user._id` with `.select("+password")`, verifies `currentPassword` (`401` if incorrect), hashes `newPassword` with cost `12`, saves user, and returns `{ message: "Password updated" }`.
- **Token payload**: `{ id: user._id }`, signed using `JWT_SECRET` and `JWT_EXPIRES_IN || "7d"`.

### Mood Check-Ins (`controllers/moodController.js`)

- **`create`**:
  - Uses client-supplied `date` if it matches `/^\d{4}-\d{2}-\d{2}$/`; otherwise generates `localDateKey()` (`YYYY-MM-DD` in server local time) so clients can align entries with the user's local calendar day.
  - Checks for an existing entry matching `{ user: req.user._id, dateKey }` and returns `409` (`"You've already logged a mood for this date"`) if present.
  - Coerces `rating` with `Number(rating)`, defaults `note` to `""`, creates `MoodEntry`, and returns `201`.
- **`list`**: Filters by `req.user._id` plus optional `req.query.date` (`dateKey`) and `req.query.mood`, sorted by `{ dateKey: -1 }`.
- **`remove`**: Calls `MoodEntry.findOneAndDelete({ _id: req.params.id, user: req.user._id })`; returns `404` if not found or `{ message: "Deleted" }`.

### Generic CRUD Factory (`controllers/crudFactory.js` & `routes/exercises.js`)

`crudFactory(Model, fields)` creates three user-scoped handlers for CBT exercise models:
- **`create`**: Initializes `{ user: req.user._id }`, copies only whitelisted `fields` present on `req.body` (`!== undefined`), persists with `Model.create(data)`, returns `201`.
- **`list`**: Returns all documents for `req.user._id` sorted by `{ createdAt: -1 }`.
- **`remove`**: Deletes `{ _id: req.params.id, user: req.user._id }`; returns `404` if absent or `{ message: "Deleted" }`.

Configured in [routes/exercises.js](routes/exercises.js) (all routes guarded by `auth`):
- `thoughts` -> `ThoughtRecord`, fields: `["situation", "thought", "emotion", "evidenceFor", "evidenceAgainst", "balanced", "action"]`
- `gratitude` -> `GratitudeEntry`, fields: `["items", "win", "intention"]`
- `distortions` -> `DistortionEntry`, fields: `["pattern", "ownAlt"]`

### Dashboard Stats & History (`controllers/statsController.js`)

- **`dashboard`**:
  - Runs 4 queries in parallel via `Promise.all`: all `MoodEntry` docs for the user (sorted `{ dateKey: -1 }`) and `countDocuments` for `ThoughtRecord`, `GratitudeEntry`, and `DistortionEntry`.
  - **Streak calculation**: Builds a `Set` of `dateKey` strings. Starts `cursor` at `today` (server local date); if `today` has no mood entry, shifts `cursor` back 1 day to yesterday, then counts consecutive backwards days present in the `Set`.
  - **Rolling windows**: Iterates `0..29` days back from `today` to compute `monthDays` (30-day logged mood count) and `weekDays` (7-day logged mood count).
  - **Distribution**: Initializes all 7 `MOODS` keys to `0` and increments per mood entry.
  - **Response**:
    ```json
    {
      "todayMood": "Calm",
      "streak": 3,
      "totalSessions": 12,
      "weekDays": 4,
      "monthDays": 9,
      "distribution": { "Happy": 2, "Calm": 3, "Neutral": 1, "Sad": 0, "Angry": 0, "Anxious": 1, "Tired": 0 },
      "calendar": [{ "date": "2026-12-15", "mood": "Calm", "rating": 4 }],
      "counts": { "mood": 7, "thought": 2, "gratitude": 2, "distortion": 1 }
    }
    ```
- **`history`**:
  - Accepts query parameters `type` (`"all"` default, or `"mood"`, `"thought"`, `"gratitude"`, `"distortion"`), `mood` (optional mood enum filter), and `search` (case-insensitive substring).
  - Normalizes each entry into `{ id, type, date: createdAt, title, detail }`:
    - `mood`: `title: "Mood check-in - <mood>"`, `detail: note || "Stress: <stress>"`
    - `thought`: `title: "Thought record"`, `detail: situation`
    - `gratitude`: `title: "Gratitude journal"`, `detail: items.join(", ")`
    - `distortion`: `title: "Distortion checked - <pattern>"`, `detail: ownAlt || "No alternative written."`
  - When `mood` query param is truthy, non-mood entry types are skipped.
  - Filters in-memory by checking if `search` appears in `"<title> <detail>"` (lowercased) and sorts descending by `date`.

---

## 7. API Endpoints Reference

All endpoints accept and return JSON (`Content-Type: application/json`). Protected routes require `Authorization: Bearer <token>`.

### Health & Public Data

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns `{ "status": "ok" }` |
| `GET` | `/api/affirmations/random` | Public | Returns `{ "affirmation": "<random string from data/affirmations.json>" }` |

### Authentication (`/api/auth`)

Rate limiter on `/register` and `/login`: max **30 requests per 15 minutes** (`standardHeaders: true`, `legacyHeaders: false`).

| Method | Path | Auth | Request Body | Responses |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public (rate-limited) | `{ name, email, password }` | `201` `{ token, user }`, `400`, `409` |
| `POST` | `/api/auth/login` | Public (rate-limited) | `{ email, password }` | `200` `{ token, user }`, `401` |
| `GET` | `/api/auth/me` | Protected | — | `200` `{ user }`, `401` |
| `PUT` | `/api/auth/change-password` | Protected | `{ currentPassword, newPassword }` | `200` `{ message }`, `400`, `401` |

### Moods (`/api/moods`)

| Method | Path | Auth | Parameters / Body | Responses |
|---|---|---|---|---|
| `POST` | `/api/moods` | Protected | Body: `{ mood, rating, stress, note?, date? }` | `201` MoodEntry, `400`, `409` |
| `GET` | `/api/moods` | Protected | Query: `?date=YYYY-MM-DD&mood=...` | `200` `[MoodEntry]` |
| `DELETE` | `/api/moods/:id` | Protected | Param: `id` | `200` `{ message: "Deleted" }`, `400`, `404` |

### CBT Exercises (`/api/thoughts`, `/api/gratitude`, `/api/distortions`)

| Resource | Endpoints | Required Body Fields | Optional Body Fields |
|---|---|---|---|
| Thoughts | `POST /api/thoughts`, `GET /api/thoughts`, `DELETE /api/thoughts/:id` | `situation`, `thought`, `balanced` | `emotion`, `evidenceFor`, `evidenceAgainst`, `action` |
| Gratitude | `POST /api/gratitude`, `GET /api/gratitude`, `DELETE /api/gratitude/:id` | `items` (array of 3 strings), `win`, `intention` | — |
| Distortions | `POST /api/distortions`, `GET /api/distortions`, `DELETE /api/distortions/:id` | `pattern` (enum) | `ownAlt` |

### Analytics & History (`/api`)

| Method | Path | Auth | Query Parameters | Responses |
|---|---|---|---|---|
| `GET` | `/api/stats/dashboard` | Protected | — | `200` dashboard metrics object |
| `GET` | `/api/history` | Protected | `?type=all\|mood\|thought\|gratitude\|distortion&mood=...&search=...` | `200` sorted array of normalized history items |

---

## 8. Implementation Notes & Constraints

- **Ownership isolation:** Every protected resource query (`MoodEntry`, `ThoughtRecord`, `GratitudeEntry`, `DistortionEntry`) scopes reads and deletes by `user: req.user._id`.
- **No update (`PUT`/`PATCH`) routes for entries:** Entries are append/list/delete only; only user passwords have an update route (`PUT /api/auth/change-password`).
- **Timezone handling:** `POST /api/moods` allows clients to pass a local `YYYY-MM-DD` `date` string, while `GET /api/stats/dashboard` computes `today`, `streak`, `weekDays`, and `monthDays` using the server's local date (`new Date()`).
- **In-memory history aggregation:** `GET /api/history` fetches matching collections for the user and filters/sorts in JavaScript rather than using MongoDB `$text` search or aggregation pipelines.
- **Testing:** No automated test runner or test suite is currently configured in `package.json`.
