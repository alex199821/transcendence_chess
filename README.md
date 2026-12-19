*This project has been created as part of the 42 curriculum by mring, auplisas, mpoplow, kmummadi, opetrovs.*

# transcendence_chess

## Description

A real-time online chess platform. Users register, add friends, play live 1v1 matches with server-validated moves, climb an Elo rating, earn achievements, and appear on a leaderboard. Games are played over WebSockets, moves are validated and executed on the backend, and finished games are stored with their PGN, result, termination reason, and rating changes.

**Key features**

- Email/password authentication with hashed passwords (argon2) and signed login cookies (JWT).
- Live 1v1 matches over Socket.IO: matchmaking, server-validated moves, resignation, reconnection with a 60-second grace period, and a public list of games being played.
- FIDE Elo rating (K=40 for the first 30 finished games, K=20 after), updated in the same transaction that ends the game.
- Match history, per-user statistics, achievements, and a leaderboard, all derived from the `games` and `rating_points` tables.
- Friends: send, accept, decline, cancel, remove; friend requests and friend lists visible on the friends page and on user profiles.
- User profiles with avatar upload, display-name editing, Elo history chart, and achievements.
- Full internationalisation: English, German, Swedish, and Swabian (a German dialect with a German fallback). Language switcher in the header.
- Privacy Policy and Terms of Service pages.

The project is split into a FastAPI backend (Python), a React + Vite + TypeScript frontend, a PostgreSQL database, and an nginx reverse proxy, all running in Docker. The backend contains its own README (`backend/README.md`) describing file layout and reasoning in detail; the frontend README (`frontend/README.md`) covers the UI stack, i18n workflow, and development setup.

## Instructions

### Prerequisites

- Docker Engine 24+
- Docker Compose v2 (the `docker compose` plugin, not the legacy `docker-compose`)
- GNU Make (or compatible)
- A modern browser (Chrome is the reference; Firefox, Safari, and Edge are expected to work but not formally certified)
- Port `8443` free on the host. Internal ports `3000` (backend), `5432` (PostgreSQL), and the nginx container are not exposed.

### Configuration

The repository ships with `.env.example`. Copy it:

```bash
cp .env.example .env
```

Edit `.env` and set:

| Variable | What it is |
|---|---|
| `POSTGRES_USER` | PostgreSQL user (e.g. `chess`) |
| `POSTGRES_PASSWORD` | PostgreSQL password |
| `POSTGRES_DB` | Database name (e.g. `chess`) |
| `DATABASE_URL` | Full connection string (see `.env.example`); usually derivable from the above |
| `JWT_SECRET` | 32+ character secret that signs login tokens. Generate with `openssl rand -hex 32`. The backend refuses to start if shorter than 32 characters. |

The `.env` file is git-ignored.

### Run

From the repository root:

```bash
make
```

This builds the containers, applies all Alembic database migrations automatically on backend startup (see `backend/entrypoint.sh`), and starts the stack. When complete:

- **Frontend**: <https://localhost:8443>
- **API health**: <https://localhost:8443/api/health> — should respond `{"status":"ok","database":"ok",...}`
- **API documentation**: <https://localhost:8443/api/docs> — OpenAPI with "Try it out" for every endpoint

The HTTPS certificate is self-signed for `localhost`. Browsers will warn once. Click "Advanced" → "Proceed" (Chrome, Edge), or accept the certificate in your browser's prompt (Firefox, Safari).

### Common operations

| Command | Effect |
|---|---|
| `make` | Apply code changes and restart the stack; keeps the database. |
| `make re` | Wipe containers, local images, and database data, then rebuild from scratch. |
| `make down` | Stop the stack (data survives) |
| `make clean` | Stop and delete all containers and volumes (database data lost) |
| `docker compose restart backend` | Restart the backend (does not reload code; use `make` for that) |
| `docker compose logs backend --tail 20` | Show recent backend logs |
| `docker compose exec db psql -U $POSTGRES_USER` | Open a psql shell against the running database |
| `make test` | Run the backend test suite |

### Tests

The backend ships with a pytest suite. Tests run inside the backend container and use a separate `chess_test` database, emptied before each test; they never touch live data.

```bash
docker compose exec backend pytest -v
```

Coverage:

- `configuration_tests.py` — shared test setup: creates `chess_test` if absent, empties all tables before each test, points `get_session` and `sockets.SessionLocal` at the test database, and provides the `client` fake browser used by every test file
- `test_auth.py` — register, login, logout, token validation, expired/invalid tokens
- `test_users.py` — user search, profile, avatar upload (size, type, replacement), display-name change
- `test_friends.py` — friend requests lifecycle, friend removal, online status propagation
- `test_sockets.py` — Socket.IO connection, matchmaking, moves, game endings (checkmate, resign, threefold, abandonment, reconnection), spectators, lobby updates
- `test_live_games.py` — chess helpers (whose turn, legal moves, endings, PGN)
- `test_elo.py` — expected-score and K-factor logic
- `test_stats.py` — match history, per-user statistics, achievements
- `test_leaderboard.py` — leaderboard sorting, tie-break, pagination
- `test_health.py` — server and database reachable

## Technical Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend framework | **React** (via **Vite**, **TypeScript**) | Component model fits a data-heavy UI (live board, friends, profile, leaderboard); Vite for fast development and simple build output |
| Frontend styling | **Tailwind CSS** | Utility-first; consistent spacing and colour across every page without writing and maintaining a bespoke CSS file per component |
| Frontend i18n | **i18next + react-i18next** | Four languages with fallback (Swabian → German → English); typed keys so typos are caught at build time; DeepL integration for first-draft translations |
| Frontend state | React `useState` / `useEffect` only | The app is small enough that adding Redux/Zustand would be overhead |
| Backend framework | **FastAPI** (Python) | Async by default, Pydantic validation, auto-generated OpenAPI/Swagger, minimal boilerplate |
| Backend real-time | **Socket.IO** (via `python-socketio`) | Bidirectional WebSocket with polling fallback, reconnect handling, and rooms — all needed for live games and spectators |
| Backend auth | **PyJWT** + **argon2-cffi** | JWT in a HttpOnly cookie; argon2 for password hashing (OWASP recommendation) |
| Chess rules | **python-chess** | Well-tested rules engine: legal moves, endings, PGN, promotion, castling, en passant — the server is the single source of truth |
| Database | **PostgreSQL 16** | ACID guarantees, native `COUNT(*) FILTER` for aggregate queries, mature JSON and timestamp handling. Chosen over MySQL for stronger strictness defaults and over SQLite for concurrent multi-user safety |
| ORM | **SQLAlchemy 2.x** (async) + **Alembic** | Typed Python models that mirror the schema; Alembic keeps every team member's database in sync automatically on container start |
| Reverse proxy | **nginx** (HTTPS, self-signed for localhost) | Single entry point on port 8443; terminates TLS; serves the built frontend statically; proxies `/api` and `/socket.io` to the backend |
| Containerisation | **Docker** + **Docker Compose** | Single `make` starts everything; identical environment for every team member and evaluator |

Notable choices:

- **In-memory live games, database for finished games.** A `RunningGame` (board, players) lives in `running_games` (a dict in `backend/app/live_games.py`) while the game is in progress. `python-chess` board objects are not serialisable to the database, and re-reading the board from a PGN on every move would be slower than keeping it in memory. When a game ends, everything is written to `games` and `rating_points` in one transaction.
- **Single worker.** Live games are state, so the backend runs with `--workers 1` (`entrypoint.sh`). Horizontal scaling would require moving the live state — `running_games`, `connections`, `queue`, `leave_timers` — into a shared store such as Redis, plus Socket.IO's Redis adapter for cross-worker message delivery. For a peer-grading environment, one worker is both sufficient and correct.
- **Server validates every move.** Clients optimistically move pieces locally to keep the UI responsive, but the server is authoritative; `illegal_move` / `not_your_turn` / `not_in_game` reset the board on the client. A tampered client cannot place pieces where the rules forbid it.

## Database Schema

Four tables, PostgreSQL, managed by Alembic. Table names and columns below are exactly what `backend/app/models.py` produces.

### `users`

| Column | Type | Constraints |
|---|---|---|
| `id` | integer | PK, auto-increment |
| `email` | varchar(254) | unique, not null |
| `display_name` | varchar(20) | unique, not null |
| `password_hash` | varchar(255) | nullable |
| `avatar_path` | varchar(255) | nullable |
| `elo` | integer | not null, default 1200 |
| `intra_id` | integer | unique, nullable — present in the schema but **unused**: no 42 OAuth is implemented, so every row has `NULL` here |
| `created_at` | timestamptz | not null, default `now()` |

### `games`

| Column | Type | Constraints |
|---|---|---|
| `id` | integer | PK, auto-increment |
| `white_id` | integer | FK → `users.id`, indexed |
| `black_id` | integer | FK → `users.id`, indexed |
| `result` | varchar(7) | nullable while the game is running; `"1-0"`, `"0-1"`, or `"1/2-1/2"` when finished |
| `termination` | varchar(30) | nullable while running; `"checkmate"`, `"resignation"`, `"abandoned"`, `"stalemate"`, `"threefold_repetition"`, `"fifty_moves"`, `"insufficient_material"`, etc. |
| `pgn` | text | default `""`; all moves in Standard Algebraic Notation |
| `started_at` | timestamptz | not null, default `now()` |
| `ended_at` | timestamptz | nullable; set in the same transaction that sets `result` |

### `friendships`

| Column | Type | Constraints |
|---|---|---|
| `id` | integer | PK, auto-increment |
| `from_id` | integer | FK → `users.id`, indexed |
| `to_id` | integer | FK → `users.id`, indexed |
| `accepted` | boolean | not null, default `false` |
| `created_at` | timestamptz | not null, default `now()` |

Unique index `uq_friendships_pair` on `(least(from_id, to_id), greatest(from_id, to_id))` — exactly one row per unordered pair of users, so an outstanding request cannot be duplicated by both asking at the same moment.

### `rating_points`

| Column | Type | Constraints |
|---|---|---|
| `id` | integer | PK, auto-increment |
| `user_id` | integer | FK → `users.id`, indexed |
| `game_id` | integer | FK → `games.id`, indexed |
| `elo` | integer | not null; the user's rating *after* this game |
| `date` | timestamptz | not null, default `now()` |

One row per player per finished game. `users.elo` always equals the most recent row for that user; the history is used for the profile chart.

### Relationships

```
users ──┬──< games.white_id
        ├──< games.black_id
        ├──< friendships.from_id
        ├──< friendships.to_id
        └──< rating_points.user_id
games ────< rating_points.game_id
```

No foreign key cascade is configured; deletions are not exposed by the API.

## Features

Each feature lists who implemented it. Attribution is derived from the repository history.

| Feature | Who | What it does |
|---|---|---|
| Project scaffolding, Docker, nginx, Make | auplisas | Repo structure, docker-compose, nginx TLS termination, `make` orchestration |
| Configuration and database connection | auplisas | `.env` loading, async SQLAlchemy engine, session factory |
| Users table + Alembic | auplisas | First migration, `users` model |
| Auth: register, login, logout, `me` | auplisas | Argon2 password hashing, JWT cookie, all validation and error codes |
| Friends backend | auplisas | Endpoints, migration, online status, 409-on-race behaviour |
| User search, profile, avatar upload, display-name change | auplisas | Backend endpoints; avatar file validation by content, size cap, atomic replacement |
| Games table | auplisas | Second migration, `games` model |
| Socket.IO live connection and online status | auplisas | `connect`, `disconnect`, session storage, connection set |
| Matchmaking | auplisas | Queue, `find_game`, `cancel_search`, pairing, `game_started` |
| Server-side move validation | auplisas | `move` event, `python-chess` legality check, `not_your_turn` / `illegal_move` / `not_in_game`, `game_state` broadcast |
| Game endings | auplisas | Checkmate, stalemate, threefold, fifty-move, insufficient material; result and PGN persisted |
| Reconnection grace period | auplisas | 60-second timer, `opponent_left` / `opponent_back`, `abandoned` termination if timeout |
| Spectators backend | auplisas | `watch_game`, `stop_watching`, `watching`, `watch_rejected`, `spectator_count` |
| Lobby live updates | auplisas | `join_lobby`, `leave_lobby`, `live_games_changed` |
| Chess engine prototype | mring | Initial exploration of game logic (`app/game/engine/`), later superseded by the sockets-based implementation |
| ELO rating system | mring | FIDE K-factor schedule, expected score, `rating_points` table and migration, in-transaction update on `finish_game` |
| Match history | mring | `GET /api/users/{id}/games` (paginated), plus the `GET /api/games/{id}` detail endpoint |
| User statistics | mring | `GET /api/users/{id}/stats` — wins/losses/draws, current Elo, rating history |
| Achievements | mring | Five derived achievements (`first_game`, `first_win`, `checkmate`, `ten_games`, `three_in_a_row`), endpoint and tests |
| Leaderboard | mring | `GET /api/leaderboard` — Elo-sorted, tied on wins then id, 20 entries |
| Frontend base | auplisas | Vite + React + TypeScript + Tailwind scaffold, `App.tsx` routes |
| i18n system | opetrovs | i18next, four locales (en/de/se/sw) with fallback chain, typed keys, language switcher |
| Design tokens and theming | mpoplow | Light/dark/black/rainbow themes, theme switcher, global CSS variables |
| Chess board (UI) | mpoplow | `Board.tsx`, `Square.tsx`, FEN parsing, piece rendering, click-to-move, drag-and-drop, legal-move highlighting via `chess.js` |
| Live game page | mpoplow | `GamePage.tsx` — consumes all Socket.IO events, resign, stopwatch, result display |
| Local two-player page | mpoplow | `GamePageLocal.tsx` — offline two-player board with the flip-on-turn animation |
| Chess piece artwork | mpoplow | All piece images: `.pixil` sources and `.png` exports, plus the default avatar |
| Component library | kmummadi | Button, Input, Panel, Alert, Avatar, ListRow, PlayerCard, ResultTag, PageHead, Footer, Header, LanguageSwitcher, Stopwatch |
| Login and registration pages | kmummadi | Tabs, client-side validation mirroring backend rules, error surfacing by code |
| Icons | kmummadi | SVG icon set (`check`, `close`, `draw`, `flag`, `trophy`, etc.) |
| Header and account menu | opetrovs | Responsive header, phone menu, account dropdown |
| Profile page | opetrovs | `ProfilePage.tsx` — user card, results grid, Elo chart, achievements, match history |
| Settings page | opetrovs | Profile edit, avatar upload, email display, logout |
| Friends page | opetrovs | Incoming/outgoing requests, friend list, remove friend |
| Find players page | opetrovs | Search, friend-request dispatch |
| Leaderboard page | opetrovs | Table with rank, player, Elo, W/L/D; own row highlighted |
| Privacy and Terms pages | opetrovs | Content, i18n keys in all four locales, `LegalPage.tsx` |
| DeepL translation tool | opetrovs | `npm run i18n:translate` script and docs |
| Profile picture plumbing | opetrovs | Default avatar fix, correct image URL rendering on every page |

## Modules

The subject requires 14 points to complete. Modules below are grouped by status.

### Implemented (claimed at evaluation)

| # | Module | Category | Weight | Points |
|---|---|---|---|---|
| 1 | Frontend and backend frameworks | Web – Major | Major | 2 |
| 2 | Real-time features via WebSockets | Web – Major | Major | 2 |
| 3 | ORM for the database | Web – Minor | Minor | 1 |
| 4 | Custom design system (≥ 10 reusable components) | Web – Minor | Minor | 1 |
| 5 | Multiple languages via i18n (≥ 3) | Accessibility – Minor | Minor | 1 |
| 6 | Standard user management and authentication | User Management – Major | Major | 2 |
| 7 | Game statistics and match history | User Management – Minor | Minor | 1 |
| 8 | Complete web-based game (chess) | Gaming – Major | Major | 2 |
| 9 | Remote players with reconnection | Gaming – Major | Major | 2 |
| 10 | Gamification system (achievements + leaderboard + Elo progression) | Gaming – Minor | Minor | 1 |

**Total claimed: 15 points** (14 is the requirement).

Brief justification for each:

1. **Frameworks (2).** React (Vite, TypeScript) for the frontend, FastAPI for the backend. Both are named in the subject's list of accepted frameworks. Every endpoint, route, and page is built on top of them, not around them.
2. **WebSockets (2).** Live games, matchmaking, spectators, and lobby notifications all run over Socket.IO. Every player joins a `user:{id}` room; viewers join `game:{id}`; the lobby is a broadcast room. Disconnects are handled explicitly (`opponent_left`, `opponent_back`, timed loss).
3. **ORM (1).** SQLAlchemy 2.x async models for all four tables. Every query is either a typed `select()` or an explicit `text()` when raw SQL is clearer (`/api/health`). No hand-written SQL strings for reads or writes in application code.
4. **Design system (1).** ≥ 10 reusable components used across the site: Button, Input, Panel, Alert, Avatar, ListRow, PlayerCard, ResultTag, PageHead, Footer, Header, LanguageSwitcher, Stopwatch, Square, Board. Consistent colour palette via Tailwind tokens plus CSS variables for the four themes (light/dark/black/rainbow); custom pixel fonts; custom SVG icon set. Pages are assembled from these components; no page reinvents a button or a list row.
5. **i18n (1).** English, German, Swedish, and Swabian (with German fallback for dialect gaps). All user-facing text lives in JSON locale files; no text is hard-coded in components. Switcher in the header, choice persisted in `localStorage`. Language-aware date and number formatting via `Intl`.
6. **User management (2).** Registration, login, logout, session persistence via HttpOnly JWT cookie, password hashing with argon2, avatar upload (PNG/JPEG detected by file content, 2 MB cap), display-name editing with uniqueness check, user search, per-user profile pages.
7. **Game statistics (1).** `GET /api/users/{id}/stats` returns wins, losses, draws, current Elo, and full rating history. `/api/users/{id}/games` returns paginated match history. `/api/users/{id}/achievements` returns five achievement rows with unlock timestamps. Frontend renders them on the profile page.
8. **Web-based game (2).** Complete chess implementation: rules are enforced server-side by python-chess — legal moves, castling, en passant, promotion, check, checkmate, stalemate, threefold repetition, fifty-move rule, insufficient material. PGN is generated and stored. Win/loss/draw semantics are enforced in one transaction in `finish_game`.
9. **Remote players (2).** Two players on different machines play live over WebSocket. Moves are broadcast to both players and any spectators. Latency handling: the client sends the move, the server validates and pushes the new position; the client's optimistic update is reverted on rejection. Reconnection: 60-second grace period on disconnect, `opponent_left` / `opponent_back` notifications, `abandoned` termination on timeout with the other player winning.
10. **Gamification (1).** Five achievements, an Elo-sorted leaderboard with pagination and tie-break, and a rating history chart (progression over time). That is three of the six options listed in the subject (achievements, leaderboards, XP/level via Elo progression). All persisted in the database; the profile page shows unlocked achievements with dates, locked achievements greyed out.

### Planned but not yet implemented (candidate bonus)

| Module | Category | Weight | Points | Status |
|---|---|---|---|---|
| Spectator mode (frontend UI) | Gaming – Minor | Minor | 1 | Backend complete (`watch_game`, `stop_watching`, live board pushes); frontend viewer not yet built |
| AI opponent | AI – Major | Major | 2 | Not started; python-chess can drive a bot loop over the existing `RunningGame` model |
| OAuth 2.0 (Google) | User Management – Minor | Minor | 1 | Schema ready (`users.password_hash` nullable); wiring pending |

If all planned modules ship, the total rises to 19 points. The 14-point minimum is met by the implemented set alone.

### Module dependencies confirmed

- All gaming modules depend on having a functional game (module 8) — satisfied.
- Game statistics (module 7) depends on having a game — satisfied.
- Advanced chat was not claimed, so the "User interaction" major module (which we do not have) is not a prerequisite.

## Team Information

Five members. Roles were assigned retroactively at evaluation time to reflect what each member actually did; the project ran informally during development without fixed role boundaries, and every member contributed as a Developer in practice.

| Login | Git handle(s) | Role(s) | Responsibilities |
|---|---|---|---|
| mring | maxrmax | Product Owner, Project Manager, Developer | Administrative lead for evaluation and coordination. Project scope and feature prioritisation. Backend: initial chess engine prototype, ELO rating system, match history, user statistics, achievements, leaderboard, and all related tests |
| auplisas | auplisas, alex199821 | Technical Lead / Architect, Project Manager, Developer | Stack decisions and project structure. Docker, nginx, and Make orchestration. Backend: authentication, user management, friends, socket layer, matchmaking, move validation, game endings, reconnection, spectators. Frontend base (Vite + React scaffold) |
| mpoplow | Horrjiy | Developer, Artist | Frontend: chess board and live game page, drag-and-drop, legal-move highlighting, theming system, local two-player page. All chess piece artwork (`.pixil` sources and `.png` exports) and the default avatar |
| kmummadi | Neko-Bytes | Developer | Frontend: component library, login and registration forms, SVG icon set, initial lobby page |
| opetrovs | sashapetrovskyidev | Developer | Frontend: i18n infrastructure and four language packs, header and account menu, profile, settings, friends, find-players, leaderboard, privacy and terms pages. DeepL translation tooling |

All members are also Developers: every person wrote code that is in production.

## Project Management

**Work distribution.** Ownership split along two axes: backend by mring and auplisas, frontend by mpoplow, kmummadi, and opetrovs. Within each axis, features were typically picked up as needed rather than from a pre-assigned backlog. auplisas laid the backend foundation (Docker, auth, database, sockets) and mring built the statistics and rating layer on top of it. On the frontend, kmummadi built the component library and auth pages first, mpoplow built the game page and the board, and opetrovs built the remaining pages plus i18n.

**Coordination.** Discord server as the main channel, with asynchronous check-ins and three scheduled calls over a three-week development window. There was no fixed daily or weekly cadence; work happened in bursts driven by feature needs and merge points.

**Task tracking.** GitHub Issues and pull requests. Pull requests were used consistently (visible in the git history as `Merge pull request #N from ...`). Issues existed but were used loosely — much of the coordination happened directly in Discord. The git history is the more accurate record of what was built and when.

**Code integration.** Feature branches merged into `develop`. Merge commits are preserved. No member pushed directly to `main`; `develop` was the integration branch.

**Communication.** Discord. Code reviews happened in the form of pull request discussions, not formal review assignment.

## Individual Contributions

### mring — Product Owner, Project Manager, Developer

- **Backend**
  - Initial chess engine prototype (`app/game/engine/game.py` in early commits, later replaced by the socket-based `live_games.py`).
  - ELO rating system: `expected_score`, `k_factor` (FIDE K=40/20 split), `games_played_before`, integration into `finish_game`, `RatingPoint` model and Alembic migration, `test_elo.py`.
  - Match history endpoint and `GET /api/games/{id}` detail endpoint.
  - `user_stats` endpoint: aggregated W/L/D with `COUNT(*) FILTER`, Elo history from `rating_points`.
  - `user_achievements` endpoint: five achievements derived from game rows.
  - `leaderboard` endpoint: aggregated per-user record across both colour sides, ordered by Elo with `wins DESC, id ASC` tie-break.
  - Backend tests for all the above (`test_stats.py`, `test_leaderboard.py`).

- **Project management**
  - Administrative coordination for the evaluation session.
  - Product scope decisions during early design (chess as the game, ELO and match history as required features).

### auplisas — Technical Lead / Architect, Project Manager, Developer

- **Infrastructure**
  - Initial repository structure, Docker Compose, backend Dockerfile, nginx HTTPS termination, Make orchestration.
  - Async SQLAlchemy setup (`db.py`), configuration from `.env` (`config.py`), Alembic baseline.

- **Backend**
  - `users` model and first Alembic migration; `games` and `friendships` migrations.
  - Authentication: register, login, logout, `me`; argon2 hashing; JWT cookie; error-code rewriting across the API.
  - User search, profile read, display-name update, avatar upload (file type by content, size cap, atomic replace), avatar volume and nginx serving.
  - Friends: send, accept, decline, cancel, remove; online-status propagation.
  - Socket layer: `connect` / `disconnect`, session storage, connection set, `is_online`.
  - Matchmaking: `find_game`, `cancel_search`, `matchmaking_lock`, `game_started`.
  - Move validation: `move` event, python-chess legality, all rejection reasons, `game_state` broadcast to both players and spectators.
  - Game endings: checkmate, stalemate, threefold, fifty-move, insufficient material; persisted to `games` with PGN.
  - Reconnection: 60-second timer, `opponent_left` / `opponent_back`, `abandoned` on timeout.
  - Spectators: `watch_game`, `stop_watching`, `watching`, `watch_rejected`, `spectator_count`, live-games list update via `live_games_changed`.

- **Frontend**
  - Initial Vite + React + TypeScript + Tailwind scaffold, `App.tsx` routing skeleton.

### mpoplow — Developer, Artist

- **Frontend**
  - Empty chess board, then static pieces, then movable pieces with FEN parsing.
  - Live game page (`GamePage.tsx`): consumes `game_started`, `game_state`, `game_over`, `move_rejected`, `opponent_left`, `opponent_back`, `game_resumed`.
  - Drag-and-drop and click-to-move on the board; legal-move highlighting via `chess.js`.
  - Local two-player page (`GamePageLocal.tsx`) with the flip-on-turn animation.
  - Theme system: light, dark, black, rainbow — CSS variables, theme switcher in the header.
  - "Fun" movable board on the login page.
  - Bug fixes on the header/footer and a small backend fix in `.env.example` and `config.py`.

- **Artwork**
  - All chess piece art: `.pixil` source files and `.png` exports for both colours in two styles (normal and themed "heaven/hell").
  - Default profile avatar image.

### kmummadi — Developer

- **Frontend**
  - Component library used by every other page: Button, Input, Panel, Alert, Avatar, ListRow, PlayerCard, ResultTag, PageHead, Footer, Header, LanguageSwitcher.
  - SVG icon set (check, close, draw, eye, flag, friends, home, language, logout, plus, search, settings, trophy, user).
  - Login and registration page with tabs, client-side validation matching backend rules, per-field error display driven by backend error codes (`email_taken`, `display_name_taken`).
  - Initial lobby page scaffolding.

### opetrovs — Developer

- **Frontend**
  - i18n infrastructure: i18next setup, four locales (en, de, se, sw) with Swabian falling back to German, typed keys via `i18next.d.ts`, language switcher, `useLocale` for `Intl` formatting, `check-locales.mjs` and `translate-missing.mjs` (DeepL) scripts.
  - Header redesign with phone menu and account menu.
  - Profile page: user card, results grid, Elo chart, achievements list, match history.
  - Settings page: profile edit, avatar upload, email display, logout.
  - Friends page: incoming/outgoing requests, friend list, remove friend.
  - Find players page: search, friend-request dispatch.
  - Leaderboard page: table with rank, player, Elo, W/L/D; own row highlighted.
  - Privacy Policy and Terms of Service pages with full content in all four languages.
  - Profile picture plumbing: correct URL rendering, default avatar fix, correct display across all pages.

## Resources

### Documentation and references

- **FastAPI** — <https://fastapi.tiangolo.com>
- **SQLAlchemy 2.x** — <https://docs.sqlalchemy.org/en/20/>
- **Alembic** — <https://alembic.sqlalchemy.org>
- **python-chess** — <https://python-chess.readthedocs.io>
- **python-socketio** — <https://python-socketio.readthedocs.io>
- **Socket.IO protocol** — <https://socket.io/docs/v4/>
- **React** — <https://react.dev>
- **Vite** — <https://vitejs.dev>
- **Tailwind CSS** — <https://tailwindcss.com>
- **i18next** — <https://www.i18next.com>
- **PostgreSQL** — <https://www.postgresql.org/docs/16/>
- **nginx** — <https://nginx.org/en/docs/>
- **FIDE rating regulations** — <https://handbook.fide.com/chapter/B022022> (source of the K-factor schedule)
- **OWASP Password Storage Cheat Sheet** — <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html> (basis for choosing argon2)

### AI usage

AI assistants were used across the project by every team member, primarily for research (reading library documentation, clarifying framework and language behaviour) and for syntax (reducing time on boilerplate and repetitive patterns). Design decisions, structure, and final review of every file were carried out by the team. No component was accepted without a team member reading and understanding it. Architectural choices — in-memory live games, server-authoritative move validation, transaction-scoped rating updates, single-worker deployment — were made by the team, not by AI.

Every member is expected to be able to explain any part of the code they wrote during evaluation.