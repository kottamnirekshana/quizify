# Quizify

A MERN quiz and learning platform in **one project**: React + Vite frontend (`client/`) and Node/Express/Socket.IO backend (`server/`), started together from the project root.

## Quick start

Requires Node 18+ and a running MongoDB (local or Atlas).

```bash
npm run setup                      # installs root, server and client dependencies
cp server/.env.example server/.env # then set MONGO_URI and a long random JWT_SECRET
npm run seed:admin                 # creates the admin account from server/.env
npm run dev                        # API on :5000, app on http://localhost:5173
```

Open http://localhost:5173. In dev, Vite proxies `/api` and the websocket to the Express server, so there is nothing else to configure.

**Production (single server):**
```bash
npm run build    # builds client/dist
npm start        # Express serves the API, websockets AND the built React app on :5000
```
Set `CLIENT_URL` in `server/.env` to your public URL so invite links and CORS are correct.

## What each role can do

| Role | Sign-up | Features |
|------|---------|----------|
| Student | Register page | Browse and filter the quiz library, take quizzes with instant scoring and answer review, results history with average and best, join live games |
| Host | Register page ("Quiz creator") | Create/edit/delete quizzes (questions, options, marks, difficulty, live timers), see student performance per quiz, run live games |
| Admin | `npm run seed:admin` only | Platform statistics, enable/disable/remove host accounts |

Guests (no account) can join live games that the host set to "anyone".

## Live quiz

1. Host clicks **Host live** on a quiz, chooses an access policy and gets a six-digit PIN plus an invite link (`/join?pin=123456`).
2. Players enter the PIN (or open the link) and a nickname. The join screen checks the PIN and tells them if a login is required.
3. Host starts the game. The server runs each question's timer, accepts only on-time answers, ends the round early when everyone has answered, shows the correct answer and leaderboard for 5 seconds, then moves on automatically.
4. Scoring: a correct answer earns 500 to 1000 points per mark depending on speed. Ties are broken by total response time.

Access policies: `guest` (anyone, unlimited), `one` / `two` (login required, 1 or 2 finished games of that quiz per account; reconnecting to the same game never costs an attempt).
Final results are saved on the game record, and logged-in players also get a "live" entry in their results history.

## Project layout

```
quizify/
  package.json          root scripts (setup, dev, build, start, seed:admin)
  client/               React + Vite app
    src/pages/          Login, Register, Library, TakeQuiz, History, Join, Play,
                        MyQuizzes, QuizEditor, QuizPerformance, HostGame, Admin
    src/components/     Navbar, Leaderboard, useCountdown
  server/
    server.js           Express + Socket.IO bootstrap, serves client/dist in production
    models/             User, Quiz, Attempt, Game
    routes/             auth, quizzes, attempts, games, admin
    sockets/liveQuiz.js live game engine
    utils/              evaluate.js (scoring), seedAdmin.js
```

## REST API summary (JSON, `Authorization: Bearer <token>`)

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Quizzes: `GET /api/quizzes` (filters: subject, category, difficulty, q), `GET /api/quizzes/meta/filters`, `GET /api/quizzes/mine`, `GET|PUT|DELETE /api/quizzes/:id`, `POST /api/quizzes`, `GET /api/quizzes/:id/performance`
- Attempts: `POST /api/attempts/quizzes/:quizId/submit`, `GET /api/attempts/mine`, `GET /api/attempts/:id`
- Games: `POST /api/games`, `GET /api/games/mine`, `GET /api/games/lookup/:pin`, `GET /api/games/:id`
- Admin: `GET /api/admin/stats`, `GET /api/admin/hosts`, `PATCH /api/admin/hosts/:id/status`, `DELETE /api/admin/hosts/:id`

Socket events: client sends `host:join`, `host:start`, `host:skip`, `host:end`, `player:join`, `player:answer`; server sends `game:lobby`, `game:players`, `joined`, `question:start`, `question:progress`, `answer:received`, `question:end`, `game:over`, `error:message`.

## Notes and limits

- Live game state is held in memory: run a single server instance. A game in progress cannot survive a server restart (an unstarted lobby can be reopened).
- A guest who refreshes the page mid-game cannot reclaim their seat; logged-in players can.
- Change the admin password and use a strong `JWT_SECRET` before deploying.
- Not included: automated tests, password reset, email verification.
- The code was syntax-checked, and the scoring logic was run on sample input, but the app has not been run end to end against a live MongoDB or browser in this environment (no package installs were possible here). Run through the flow once after `npm run setup`: register a host, create a quiz, host a game from one browser and join from another.
