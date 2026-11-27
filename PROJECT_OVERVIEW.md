# Online Chess — Project Overview

Last updated: 2026-11-27

## What we're building

We are building a small online chess website for the 42 **ft_transcendence** project (subject v21.2). Two logged-in players play each other live in the browser, and anyone logged in can watch a running game.

- **Goal:** pass. Every mandatory rule in the subject is met, and we claim 16 module points.
- **Scope rule:** a feature goes in only if the subject requires it or it earns one of our module points. Nothing extra.
- **Deadline:** 2026-12-12.

## How a game works

```mermaid
flowchart TD
    login["Log in / Register"] --> home["Home (lobby)"]
    home --> find["Find a game<br/>wait for any opponent"]
    home --> challenge["Challenge a friend<br/>online friends only"]
    home --> pick["Watch a live game<br/>pick one from the list"]
    find --> game["Game<br/>move, offer a draw, resign"]
    challenge --> game
    pick --> watch["Watch<br/>same board, no buttons"]
    game --> lost["Connection lost<br/>60 s to come back, or you lose"]
    lost -->|back in time| game
    lost -->|too late| over
    game --> over["Game over<br/>checkmate, stalemate, draw or resign<br/>result saved to match history"]
    watch --> over
    over -->|back to Home| home
```

Find a game and Challenge a friend both lead to the same Game screen. A player who closes the site mid-game has 60 s to come back, and their opponent sees a countdown. Spectators get the same Game over message as the two players.

## Screens

These are all the screens of the site. Every screen except Log in / Register needs a logged-in user. A footer on every screen links to Privacy Policy and Terms of Service.

| Screen | What the user sees and does | Backend it talks to |
| --- | --- | --- |
| Log in / Register | Email + password form, "Log in with 42" button | `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me` |
| Home (lobby) | "Find a game" button (shows "searching…" + Cancel), online friends with a Challenge button, live games list with a Watch button | socket `find_game`, `cancel_search`, `join_lobby`; `GET /api/games/live` |
| Game | The board, both players (name, avatar, Elo), whose turn it is, Resign, Offer draw, Accept / Decline when the opponent offers, a 60 s banner when the opponent disconnects, a result panel at the end | socket `move`, `resign`, `offer_draw`, `accept_draw`, `decline_draw`, `rejoin_game` |
| Watch | The same board, read-only, no buttons | socket `watch_game`, `stop_watching` |
| Profile | Avatar, name, Elo, online dot, wins / losses / draws, Elo-over-time chart, achievements, match history (date, opponent, result), Add friend button | `GET /api/users/{id}`, `/stats`, `/achievements`, `/games` |
| Finished game | The moves of one past game, opened from match history (optional; the endpoint exists) | `GET /api/games/{id}` |
| Find players | Search by name, Add friend | `GET /api/users?search=`, `POST /api/friends/requests` |
| Friends | Friends with online status, requests you got (Accept / Decline), requests you sent (Cancel), Remove friend | `GET /api/friends` + accept / decline / remove |
| Leaderboard | Rank, player, wins, losses, draws | `GET /api/leaderboard` |
| Settings | Change display name, upload avatar | `PATCH /api/users/me` (avatar endpoint not built yet) |
| Privacy Policy, Terms of Service | Real text about this site, linked from the footer | none |

**Rules every screen must follow (from the subject):**

- Works in the latest Google Chrome, with no warnings or errors in the browser console.
- Works on phone, tablet and desktop widths (responsive), and is accessible.
- Forms check input before sending, using the same rules as the backend. Display name: 3–20 characters, letters, digits, `_` or `-`. Password: 8–128 characters, at least one letter and one digit.
- Privacy Policy and Terms of Service must have real content. Empty or placeholder pages mean the whole project is rejected.
- All text on screen exists in all 3 languages, including Privacy Policy, Terms of Service and messages from the server (e.g. "Not your turn"). A language switcher is always visible.

## Features and module points

Our 12 modules add up to 16 points; the subject needs 14. At evaluation, a module counts only if it fully works, so the 2 extra points are our safety margin.

| Module | Points | What it means in our app | Backend |
| --- | --- | --- | --- |
| Frontend framework: React | 1 | The whole site is a React app | Not needed |
| Backend framework: FastAPI | 1 | The server is written with FastAPI | Done |
| ORM: SQLAlchemy | 1 | Database tables are Python classes | Done |
| Web game (major) | 2 | Real chess rules. The server checks every move. A game ends by checkmate, stalemate, a draw or resigning | Done |
| Remote players (major) | 2 | Two players on two computers. A player who leaves has 60 s to come back, or loses | Done |
| Real-time with WebSockets (major) | 2 | Moves, draw offers and the live games list arrive instantly over Socket.IO | Done |
| Spectator mode (minor) | 1 | Anyone logged in can watch a running game live | Done |
| Standard user management (major) | 2 | Edit your profile, upload an avatar (default picture if none), add friends and see who is online, a profile page | Partly done |
| Game stats and match history (minor) | 1 | Wins, losses, draws, Elo rating, match history, achievements, leaderboard | Partly done |
| OAuth 2.0 with 42 (minor) | 1 | "Log in with 42" button | Not started |
| Custom design system (minor) | 1 | Our own colour palette, fonts and icons, and at least 10 reusable components | Not needed |
| Multiple languages (minor) | 1 | At least 3 full languages and a language switcher. Every piece of text on screen can be translated | Not needed |

"Partly done" means the endpoints exist with the final URLs and data shapes but return fake data for now, so the frontend can already be built against them. Login and register are already real.

**Not in the project** (on purpose): chess clocks (games have no time limit), an AI opponent, tournaments, chat, game customization, games with 3 or more players.

## How the frontend talks to the backend

Everything goes through one address, https://localhost:8443. nginx serves the React app and passes two paths on to the backend:

- `/api/...`: normal JSON requests (log in, profiles, friends, stats, lists).
- `/socket.io/...`: one live connection (Socket.IO over `wss://`) for everything during a game: finding an opponent, moves, draw offers, watching, lobby updates.

**Stack:** React + Vite + TypeScript + Tailwind · FastAPI + python-socketio + python-chess · PostgreSQL 17 · nginx (HTTPS) · Docker Compose.

**What to know when building pages:**

- **Login is a cookie.** Log in / register sets an `access_token` cookie that JavaScript cannot read. The browser sends it by itself with every `/api` call and when the socket connects. On page load, call `GET /api/auth/me`; a 401 means not logged in.
- **The server is the judge.** The frontend sends a move as text, `"e2e4"` (from + to square; `"e7e8q"` promotes to a queen). It then draws whatever the next `game_state` says. The board arrives as a FEN string. A bad move gets `move_rejected` with a reason.
- **After every socket (re)connect, send `rejoin_game`.** If you are in a game, `game_resumed` puts you back in it.
- **Your colour:** compare your user id with `white.id` in `game_started`.
- **A game's last message is `game_over`**: the result, how it ended and the winner. It replaces the last `game_state`.
- **Live games list:** send `join_lobby` while the list is on screen. On `live_games_changed`, reload `GET /api/games/live`.
- **Full reference:** every endpoint, with a "Try it out" button, at https://localhost:8443/api/docs. Every socket event and its data is in the "Live events" table in [`backend/README.md`](backend/README.md).

## What's done and what's left

The server side of the game works today. What's left is the frontend, plus the backend for users, friends, stats and login extras.

**Done (backend):** register / login / logout, the "Find a game" queue, moves checked by the server, every game ending saved to the database, the 60 s reconnect, spectators, the live games list, automatic tests.

**Left on the backend:**

- [ ] Challenge an online friend (socket events not defined yet)
- [ ] Users: search, profile, edit profile
- [ ] Avatar upload with type and size checks + default picture
- [ ] Friends: real endpoints, and showing which friends are online
- [ ] Elo rating and rating history after each game
- [ ] Achievements
- [ ] Real match history, stats and leaderboard
- [ ] Log in with 42
- [ ] Remove all fake data (`# STUB` comments and `fake.py`)

**Left on the frontend:**

- [ ] Design system: palette, fonts, icons, at least 10 reusable components
- [ ] Every screen listed under Screens
- [ ] Real text for Privacy Policy and Terms of Service
- [ ] Translations: pick 3 languages, translate all text, add a language switcher
- [ ] Final check in Chrome: works at phone width, nothing in the console

Open question: how far the current frontend already is. The frontend lead (PO) can tick what's done.

## Git and running it

**Git:**

- `main` = stable, `develop` = where work comes together.
- Make your own branch from `develop` (e.g. `feature/lobby-page`) and open a pull request into `develop`.
- The subject checks that every team member has commits with clear messages, so commit your own work under your own name.

**Run it locally** (needs Docker), from the project folder:

```bash
cp .env.example .env
make
```

1. Before `make`, set `POSTGRES_PASSWORD` in `.env`, and set `JWT_SECRET` to the output of `openssl rand -hex 32`.
2. Open https://localhost:8443. Chrome warns about the certificate: click Advanced, then Proceed. That's normal, because we make our own certificate for localhost.
3. To play yourself, register two users (one in a private window) and press "Find a game" in both.

With the Vite dev server (`npm run dev`), forward `/api` and `/socket.io` to https://localhost:8443 and set the `Origin` header to https://localhost:8443. Without that, the socket connection is refused.
