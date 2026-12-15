# MindShift Backend

Node.js + Express + MongoDB (Mongoose) REST API with JWT auth and bcrypt password hashing.

## Setup
1. `npm install`
2. Copy `.env.example` to `.env` and set `JWT_SECRET` (and `MONGO_URI` if not local).
3. Start MongoDB, then `npm start` (or `npm run dev`).

## Endpoints (all JSON; protected routes need `Authorization: Bearer <token>`)
| Method | Path | Notes |
|---|---|---|
| POST | /api/auth/register | name, email, password (min 6) |
| POST | /api/auth/login | email, password |
| GET | /api/auth/me | protected |
| PUT | /api/auth/change-password | currentPassword, newPassword |
| POST/GET | /api/moods | mood, rating 1-5, stress, note, date (YYYY-MM-DD, optional). One per day. Filters: `?date=&mood=` |
| DELETE | /api/moods/:id | |
| POST/GET | /api/thoughts | situation, thought, emotion, evidenceFor, evidenceAgainst, balanced, action |
| POST/GET | /api/gratitude | items (array of 3), win, intention |
| POST/GET | /api/distortions | pattern, ownAlt |
| DELETE | /api/thoughts/:id, /api/gratitude/:id, /api/distortions/:id | |
| GET | /api/stats/dashboard | streak, week/month, distribution, calendar, counts |
| GET | /api/history | `?type=all|mood|thought|gratitude|distortion&mood=&search=` |
| GET | /api/affirmations/random | public |
