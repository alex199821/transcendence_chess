*This project has been created as part of the 42 curriculum by mring, auplisas, mpoplow, kmummadi, opetrovs.*

# Pixel Chess

## Description

**Pixel Chess** is a real-time online chess platform (42 project *ft_transcendence*). Its goal is to let people play chess against each other live in the browser, with the server checking every move. Users register, add friends, play live 1v1 matches, watch running games, climb an Elo rating, earn achievements, and appear on a leaderboard. Games are played over WebSockets, moves are validated and executed on the backend, and finished games are stored with their PGN, result, termination reason, and rating changes.

**Key features**

- Email/password authentication with hashed passwords (argon2) and signed login cookies (JWT).
- Live 1v1 matches over Socket.IO: matchmaking, server-validated moves, resignation, and reconnection with a 60-second grace period.
- Spectator mode: the lobby lists every running game, and logged-in users can watch each of them live.
- Local game: two players on one computer, with the same rules checked by the server.
- FIDE Elo rating (K=40 for the first 30 finished games, K=20 after), updated in the same transaction that ends the game.
- Match history, per-user statistics, achievements, and a leaderboard, all derived from the `games` and `rating_points` tables.
- Friends: send, accept, decline, cancel, remove; the friends page shows requests, friends, and who is online right now.
- User profiles with avatar upload, display-name editing, Elo history chart, and achievements.
- Full internationalisation: English, German, Swedish, and Swabian (a German dialect with a German fallback). Language switcher in the header.
- Four colour themes, two piece designs, and a layout for phone, tablet, and PC.
- Privacy Policy and Terms of Service pages.

The project is split into a FastAPI backend (Python), a React + Vite + TypeScript frontend, a PostgreSQL database, and an nginx reverse proxy, all running in Docker. The backend contains its own README (`backend/README.md`) describing file layout and reasoning in detail; the frontend README (`frontend/README.md`) covers the UI stack, i18n workflow, and development setup.

## Instructions

### Prerequisites

- Docker Engine 24+
- Docker Compose v2 (the `docker compose` plugin, not the legacy `docker-compose`)
- GNU Make (or compatible)
- A modern browser (Chrome is the reference; Firefox, Safari, and Edge are expected to work but not formally certified)
- Port `8443` free on the host (nginx listens there). The backend (`8000`) and PostgreSQL (`5432`) can only be reached inside Docker.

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
| `JWT_SECRET` | 32+ character secret that signs login tokens. Empty in `.env.example`, so it must be set: generate one with `openssl rand -hex 32`. The backend refuses to start if shorter than 32 characters. |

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
| `make clean` | Stop and delete all containers, the images built here, and all volumes (database data and uploaded pictures are lost) |
| `docker compose restart backend` | Restart the backend (does not reload code; use `make` for that) |
| `docker compose logs backend --tail 20` | Show recent backend logs |
| `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'` | Open a psql shell against the running database |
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
- `test_leaderboard.py` — leaderboard sorting, tie-break, top-20 limit
- `test_input_validation.py` — ids that are too big or not numbers, search text, page numbers, friend-request bodies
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
| Database | **PostgreSQL 17** | ACID guarantees, native `COUNT(*) FILTER` for aggregate queries, mature JSON and timestamp handling. Chosen over MySQL for stronger strictness defaults and over SQLite for concurrent multi-user safety |
| ORM | **SQLAlchemy 2.x** (async) + **Alembic** | Typed Python models that mirror the schema; Alembic keeps every team member's database in sync automatically on container start |
| Reverse proxy | **nginx** (HTTPS, self-signed for localhost) | Single entry point on port 8443; terminates TLS; serves the built frontend statically; proxies `/api` and `/socket.io` to the backend |
| Containerisation | **Docker** + **Docker Compose** | Single `make` starts everything; identical environment for every team member and evaluator |

Notable choices:

- **In-memory live games, database for finished games.** A `RunningGame` (board, players) lives in `running_games` (a dict in `backend/app/live_games.py`) while the game is in progress. `python-chess` board objects are not serialisable to the database, and re-reading the board from a PGN on every move would be slower than keeping it in memory. When a game ends, everything is written to `games` and `rating_points` in one transaction.
- **Single worker.** Live games are state, so the backend runs with `--workers 1` (`entrypoint.sh`). Horizontal scaling would require moving the live state — `running_games`, `connections`, `queue`, `leave_timers`, `game_page_sids` — into a shared store such as Redis, plus Socket.IO's Redis adapter for cross-worker message delivery. For a peer-grading environment, one worker is both sufficient and correct.
- **Server validates every move.** The browser only sends the move. The board changes when the server answers with the new position, so both players always see the same game. A wrong move is refused (`illegal_move` / `not_your_turn` / `not_in_game`) and the board stays as it was. A tampered client cannot place pieces where the rules forbid it.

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
| Friends backend | auplisas | Endpoints, migration, online status, one clean answer when two players ask each other at the same moment |
| User search, profile, avatar upload, display-name change | auplisas | Backend endpoints; avatar file validation by content, size cap, atomic replacement |
| Games table | auplisas | Second migration, `games` model |
| Socket.IO live connection and online status | auplisas | `connect`, `disconnect`, session storage, connection set |
| Live online status | auplisas | `player_status` event: friends, search results, and profiles show who is online without a reload |
| Matchmaking | auplisas | Queue, `find_game`, `cancel_search`, pairing, `game_started` |
| Server-side move validation | auplisas | `move` event, `python-chess` legality check, `not_your_turn` / `illegal_move` / `not_in_game`, `game_state` broadcast |
| Game endings | auplisas | Checkmate, stalemate, threefold, fifty-move, insufficient material; result and PGN persisted |
| Reconnection grace period | auplisas | 60-second timer, `opponent_left` / `opponent_back`, `abandoned` termination if timeout |
| Leaving the game page counts as leaving | opetrovs | `open_game_page` / `close_game_page`: the 60-second timer also starts when a player goes to another page |
| Countdown for an opponent who left | mpoplow, auplisas | The game page shows how many seconds they have to come back, also after a reload |
| Spectators backend | auplisas | `watch_game`, `stop_watching`, `watching`, `watch_rejected`, `spectator_count` |
| Lobby live updates | auplisas | `join_lobby`, `leave_lobby`, `live_games_changed` |
| Watch page (spectator mode) | kmummadi | `WatchPage.tsx` at `/watch/{id}` — live board, players, and result of a running game |
| Live games list in the lobby | kmummadi | Updates by itself, also after a lost connection |
| Chess engine prototype | mring | Initial exploration of game logic (`app/game/engine/`), later superseded by the sockets-based implementation |
| ELO rating system | mring | FIDE K-factor schedule, expected score, `rating_points` table and migration, in-transaction update on `finish_game` |
| Match history | mring | `GET /api/users/{id}/games` (paginated), plus the `GET /api/games/{id}` detail endpoint |
| User statistics | mring | `GET /api/users/{id}/stats` — wins/losses/draws, current Elo, rating history |
| Achievements | mring | Five derived achievements (`first_game`, `first_win`, `checkmate`, `ten_games`, `three_in_a_row`), endpoint and tests |
| Leaderboard | mring | `GET /api/leaderboard` — Elo-sorted, tied on wins then id, 20 entries |
| Input checks | mring | Ids and page numbers out of range get a 404 or an empty list instead of a server error; `make test` |
| Frontend base | auplisas | Vite + React + TypeScript + Tailwind scaffold, `App.tsx` routes |
| i18n system | opetrovs | i18next, four locales (en/de/se/sw) with fallback chain, typed keys, language switcher |
| Colours and fonts | kmummadi | Colour palette and three fonts as Tailwind tokens in `index.css` |
| Themes | mpoplow | Light/dark/black/rainbow themes, theme switcher, CSS variables |
| Chess board (UI) | mpoplow | `Board.tsx`, `Square.tsx`, FEN parsing, piece rendering, click-to-move, drag-and-drop, legal-move highlighting via `chess.js` |
| Live game page | mpoplow | `GamePage.tsx` — consumes all Socket.IO events, resign, result display |
| Promotion choice and check message | mring | Picker for the new piece when a pawn is promoted; "You are in check!" on the game page |
| Local two-player page | mpoplow, mring | `GamePageLocal.tsx` — two players on one computer, the board turns after every move. The backend checks moves, check, and game endings (`POST /api/chess/move`) |
| Chess piece artwork | mpoplow | All piece images: `.pixil` sources and `.png` exports, plus the default avatar |
| Piece designs | mpoplow | Second piece set ("heaven & hell"), chosen in the header; in an online game it changes only your own pieces on your own screen |
| Movable board on the login page | mpoplow | A small board to play with before logging in |
| Component library | kmummadi | Button, Input, Panel, Alert, Avatar, ListRow, PlayerCard, ResultTag, Footer, Header, LanguageSwitcher; overview page at `/components` |
| Page title and Elo chart | opetrovs | `PageHead.tsx`, `EloChart.tsx` |
| Login and registration pages | kmummadi, auplisas | Tabs; every field is checked in the browser first, with the same rules as the server; every error is shown at the right field |
| Icons | kmummadi | SVG icon set (`check`, `close`, `draw`, `flag`, `trophy`, etc.) |
| Header and account menu | opetrovs | Responsive header, phone menu, account dropdown |
| Profile page | opetrovs | `ProfilePage.tsx` — user card, results grid, Elo chart, achievements, match history |
| Settings page | opetrovs | Profile edit, avatar upload, email display, logout |
| Friends page | opetrovs | Incoming/outgoing requests, friend list, remove friend |
| Find players page | opetrovs | Search, friend-request dispatch |
| Leaderboard page | opetrovs | Table with rank, player, Elo, W/L/D; own row highlighted |
| Privacy and Terms pages | opetrovs | `LegalPage.tsx`, content in English, German, and Swedish (Swabian shows the German text) |
| DeepL translation tool | opetrovs | `npm run i18n:translate` script and docs |
| Profile picture plumbing | opetrovs | Default avatar fix, correct image URL rendering on every page |
| Phone and tablet layout | opetrovs, auplisas | Menu button instead of tabs below 1024 px, no sideways scrolling, leaderboard and Elo chart readable on tablets |
| Logout in all tabs | auplisas | Logging out in one tab also closes the live connection of the other tabs |
| 404 page and login guard | auplisas | Unknown addresses show a "page not found" page; pages that need a login send visitors to the login page |

## Modules

The subject requires 14 points to complete. Modules below are grouped by status.

### Implemented (claimed at evaluation)

| # | Module | Category | Weight | Points | Worked on by |
|---|---|---|---|---|---|
| 1 | Frontend and backend frameworks | Web – Major | Major | 2 | all five (base: auplisas) |
| 2 | Real-time features via WebSockets | Web – Major | Major | 2 | auplisas (server); mpoplow, kmummadi, opetrovs (browser) |
| 3 | ORM for the database | Web – Minor | Minor | 1 | auplisas, mring |
| 4 | Custom design system (≥ 10 reusable components) | Web – Minor | Minor | 1 | kmummadi, mpoplow, opetrovs |
| 5 | Multiple languages via i18n (≥ 3) | Accessibility – Minor | Minor | 1 | opetrovs, mpoplow (Swabian texts) |
| 6 | Standard user management and authentication | User Management – Major | Major | 2 | auplisas (server); kmummadi, opetrovs (pages) |
| 7 | Game statistics and match history | User Management – Minor | Minor | 1 | mring (server); opetrovs (pages) |
| 8 | Complete web-based game (chess) | Gaming – Major | Major | 2 | auplisas (server); mpoplow (board and game page); mring (promotion, check, local game) |
| 9 | Remote players with reconnection | Gaming – Major | Major | 2 | auplisas (server); mpoplow, opetrovs (game page) |
| 10 | Gamification system (achievements + leaderboard + Elo progression) | Gaming – Minor | Minor | 1 | mring (server); opetrovs (pages) |
| 11 | Spectator mode | Gaming – Minor | Minor | 1 | auplisas (server); kmummadi (watch page) |

**Total claimed: 16 points** (14 is the requirement).

How each module was implemented, and why we chose it:

1. **Frameworks (2).** React (Vite, TypeScript) for the frontend, FastAPI for the backend. React is named in the subject's list. FastAPI is not, but the list is open ("etc."), and FastAPI is a full backend framework: routing, input validation, dependency injection, API documentation. Every endpoint, route, and page is built on top of them, not around them. *Why:* five people work on the same code, and a framework gives everyone the same structure.
2. **WebSockets (2).** Live games, matchmaking, spectators, online status, and lobby notifications all run over Socket.IO. Every player joins a `user:{id}` room; viewers join `game:{id}`; the lobby is a broadcast room. Disconnects are handled explicitly (`opponent_left`, `opponent_back`, timed loss). *Why:* the other player must see a move at once; with normal requests, the browser would have to keep asking.
3. **ORM (1).** SQLAlchemy 2.x async models for all four tables. Every query is either a typed `select()` or an explicit `text()` when raw SQL is clearer (`/api/health`). No hand-written SQL strings for reads or writes in application code. *Why:* tables are normal Python classes, and text from users never becomes part of an SQL command.
4. **Design system (1).** Twelve components are reused on several pages: Button, Input, Panel, Alert, Avatar, ListRow, PageHead, Header, Footer, PlayerBar, Board, RainbowText. Smaller ones sit inside them: ResultTag, LanguageSwitcher, ThemeSwitcher, PieceSetSwitcher, Square. Consistent colour palette via Tailwind tokens plus CSS variables for the four themes (light/dark/black/rainbow); three custom fonts; 19 custom SVG icons. The basic components are shown on `/components`. *Why:* every page looks the same, and a change in one component changes the whole site.
5. **i18n (1).** English, German, Swedish, and Swabian (with German fallback for dialect gaps). All user-facing text lives in JSON locale files; no text is hard-coded in components. Switcher in the header, choice persisted in `localStorage`. Language-aware date and number formatting via `Intl`. *Why:* people should be able to play without knowing English.
6. **User management (2).** Registration, login, logout, session persistence via HttpOnly JWT cookie, password hashing with argon2, avatar upload (PNG/JPEG detected by file content, 2 MB cap, default picture without one), display-name editing with uniqueness check, friends with live online status, user search, per-user profile pages. *Why:* matches, ratings, and friends all need to know who a player is.
7. **Game statistics (1).** `GET /api/users/{id}/stats` returns wins, losses, draws, current Elo, and full rating history. `/api/users/{id}/games` returns paginated match history. `/api/users/{id}/achievements` returns five achievement rows with unlock timestamps. Frontend renders them on the profile page. *Why:* players want to see their results and how they improve.
8. **Web-based game (2).** Complete chess implementation: rules are enforced server-side by python-chess — legal moves, castling, en passant, promotion, check, checkmate, stalemate, threefold repetition, fifty-move rule, insufficient material. PGN is generated and stored. Win/loss/draw semantics are enforced in one transaction in `finish_game`. *Why:* chess has clear rules for win, loss, and draw, and a server can check every move.
9. **Remote players (2).** Two players on different computers play live over WebSocket. The browser sends the move, the server checks it and sends the new position to both players and all spectators; the board changes only then, so everyone sees the same position. Reconnection: a player who leaves or loses the connection has 60 seconds to come back. The opponent sees a countdown (`opponent_left` / `opponent_back`); after that, the game ends as `abandoned` and the opponent wins. *Why:* online chess only makes sense if the two players can sit at different computers.
10. **Gamification (1).** Three features from the subject's list: five achievements, a leaderboard sorted by Elo with a tie-break, and the Elo rating as the level system. The rating goes up and down after every game by the FIDE rules. Games and ratings are stored in the database; achievements and the leaderboard are calculated from them, so nothing is lost after a restart. Visual feedback: the Elo chart, unlocked achievements with their date, and locked ones greyed out. *Why:* a rating and achievements give players a reason to come back.
11. **Spectator mode (1).** The lobby lists every running game and updates by itself. `/watch/{id}` shows a game live: the server first sends the current position (`watching`), then every move and the result at the same moment as to the players. Spectators can only look, not move. *Why:* the server already sends every move to a room, so others can follow a game without disturbing it.

### Planned but not yet implemented (candidate bonus)

| Module | Category | Weight | Points | Status |
|---|---|---|---|---|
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
| mring | maxrmax | Product Owner, Project Manager, Developer | Administrative lead for evaluation and coordination. Project scope and feature prioritisation. Backend: initial chess engine prototype, ELO rating system, match history, user statistics, achievements, leaderboard, input checks, and all related tests. Promotion choice, check message, and the server check for the local game |
| auplisas | auplisas, alex199821 | Technical Lead / Architect, Project Manager, Developer | Stack decisions and project structure. Docker, nginx, and Make orchestration. Backend: authentication, user management, friends, socket layer, matchmaking, move validation, game endings, reconnection, spectators, live online status. Frontend base (Vite + React scaffold), 404 page, logout in all tabs |
| mpoplow | Horrjiy | Developer, Artist | Frontend: chess board and live game page, drag-and-drop, legal-move highlighting, theming system, piece designs, local two-player page, Swabian texts. All chess piece artwork (`.pixil` sources and `.png` exports) and the default avatar |
| kmummadi | Neko-Bytes | Developer | Frontend: component library, colours and fonts, login and registration forms, SVG icon set, lobby page with the live games list, watch page (spectator mode) |
| opetrovs | sashapetrovskyidev | Developer | Frontend: i18n infrastructure and four language packs, header and account menu, profile, settings, friends, find-players, leaderboard, privacy and terms pages, phone and tablet layout. DeepL translation tooling |

All members are also Developers: every person wrote code that is in production.

## Project Management

**Work distribution.** Ownership split along two axes: backend by mring and auplisas, frontend by mpoplow, kmummadi, and opetrovs. Within each axis, features were typically picked up as needed rather than from a pre-assigned backlog. auplisas laid the backend foundation (Docker, auth, database, sockets) and mring built the statistics and rating layer on top of it. On the frontend, kmummadi built the component library and auth pages first, mpoplow built the game page and the board, and opetrovs built the remaining pages plus i18n.

**Coordination.** Discord server as the main channel, with asynchronous check-ins and three scheduled calls. Development ran for about six weeks, from mid-November to late December 2026. There was no fixed daily or weekly cadence; work happened in bursts driven by feature needs and merge points.

**Task tracking.** GitHub Issues for the first list of tasks; after that, most of the coordination happened directly in Discord. The git history is the more accurate record of what was built and when.

**Code integration.** Feature branches were merged into `develop`, the integration branch: some through GitHub pull requests, most of them locally. Merge commits are preserved. The first commits (project setup) went directly to `main`; after that, all work went to `develop`, which is merged into `main` for the evaluation.

**Communication.** Discord. Code changes and bugs were discussed there; there were no formal code reviews on GitHub.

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
  - Input checks: ids and page numbers out of range get a clean answer instead of a server error (`test_input_validation.py`, `make test`).
  - `POST /api/chess/move`: checks the moves of the local game with the same rules as the online game.

- **Frontend**
  - Promotion picker and check message on the game page; check and game endings in the local game.
  - Fix: logging out closes the live connection.

- **Project management**
  - Administrative coordination for the evaluation session.
  - Product scope decisions during early design (chess as the game, ELO and match history as required features).

- **Challenges**
  - Ids that are too big for the database (above 2,147,483,647) made the server answer with a 500 error. Solved by checking every id before asking the database, with tests for such values.
  - The local game had no rules: every piece could move anywhere. Solved by sending each move to the backend, which checks it with the same function as the online game, so the rules exist only once.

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
  - Live online status: every browser is told when a player comes online or goes offline (`player_status`).
  - Spectators: `watch_game`, `stop_watching`, `watching`, `watch_rejected`, `spectator_count`, live-games list update via `live_games_changed`.

- **Frontend**
  - Initial Vite + React + TypeScript + Tailwind scaffold, `App.tsx` routing skeleton.
  - 404 page, login guard for pages that need a login, logout in all tabs, tablet layout of the leaderboard and the Elo chart.
  - Browser checks for the email and password fields of the login and registration forms.
  - Fixes for errors in the browser console.

- **Challenges**
  - Two people could register the same name at the same moment: both passed the "is it free?" check, and the second one got a 500 error. Solved by also catching the database's own "must be unique" error and answering "already taken".
  - Logging out in one tab left the other tabs connected, so the player still looked online: every tab has its own live connection. Solved with a message between the tabs (`BroadcastChannel`): when one logs out, the others close their connection too.

### mpoplow — Developer, Artist

- **Frontend**
  - Empty chess board, then static pieces, then movable pieces with FEN parsing.
  - Live game page (`GamePage.tsx`): consumes `game_started`, `game_state`, `game_over`, `move_rejected`, `opponent_left`, `opponent_back`, `game_resumed`.
  - Drag-and-drop and click-to-move on the board; legal-move highlighting via `chess.js`.
  - Local two-player page (`GamePageLocal.tsx`) with the flip-on-turn animation.
  - Theme system: light, dark, black, rainbow — CSS variables, theme switcher in the header.
  - "Fun" movable board on the login page.
  - Piece designs with a switcher in the header.
  - Countdown for an opponent who left the game.
  - Swabian texts and the pictures of the language switcher.
  - Bug fixes on the header/footer and a small backend fix in `.env.example` and `config.py`.

- **Artwork**
  - All chess piece art: `.pixil` source files and `.png` exports for both colours in two styles (normal and themed "heaven/hell").
  - Default profile avatar image.

- **Challenges**
  - Clicking and dragging had to work on the same board, but the browser also sends a click at the end of every drag. Solved by counting a press as a drag only after the pointer has moved a few pixels, and by ignoring the click right after a drag.
  - After a reload, the countdown for an opponent who left was gone, because the server sent it only once. First solved by saving the end time in the browser. Later moved to the server (auplisas), which now sends the seconds that are left when the page opens again.

### kmummadi — Developer

- **Frontend**
  - Component library used by every other page: Button, Input, Panel, Alert, Avatar, ListRow, PlayerCard, ResultTag, Footer, Header, LanguageSwitcher.
  - Colour palette and fonts as Tailwind tokens.
  - SVG icon set (check, close, draw, eye, flag, friends, home, language, logout, plus, search, settings, trophy, user).
  - Login and registration page with tabs, username and password checks in the browser, per-field error display driven by backend error codes (`email_taken`, `display_name_taken`).
  - Lobby page and its live games list, which updates by itself.
  - Watch page for spectators: live board, players, and result.

- **Challenges**
  - The icons worked on the development computer but not in Docker: the folder was called `Icons`, the code asked for `icons`, and for Linux these are two different names. Solved by renaming the folder.
  - The live games list could show old data: a slow answer could arrive after a newer one, and after a lost connection the server no longer knew that the page was open. Solved by numbering the requests and ignoring older answers, and by joining the lobby again after every reconnect.

### opetrovs — Developer

- **Frontend**
  - i18n infrastructure: i18next setup, four locales (en, de, se, sw) with Swabian falling back to German, typed keys via `i18next.d.ts`, language switcher, `useLocale` for `Intl` formatting, `check-locales.mjs` and `translate-missing.mjs` (DeepL) scripts.
  - Header redesign with phone menu and account menu.
  - Profile page: user card, results grid, Elo chart, achievements list, match history.
  - Settings page: profile edit, avatar upload, email display, logout.
  - Friends page: incoming/outgoing requests, friend list, remove friend.
  - Find players page: search, friend-request dispatch.
  - Leaderboard page: table with rank, player, Elo, W/L/D; own row highlighted.
  - Privacy Policy and Terms of Service pages with full content in English, German, and Swedish.
  - Profile picture plumbing: correct URL rendering, default avatar fix, correct display across all pages.
  - `PageHead` and `EloChart` components.
  - Phone and tablet layout: menu button below 1024 px, no sideways scrolling.
  - Leaving the game page counts as leaving the game (`open_game_page` / `close_game_page`).

- **Challenges**
  - A player who went to another page during a game did not count as gone, because the site was still connected. Solved by telling the server when the game page opens and closes: the 60-second timer starts when no tab shows the game any more. The server waits one second first, because a reload also closes and opens the page.
  - On phones and tablets, pages could be scrolled sideways, because the header and long names were wider than the screen. Solved with a menu button instead of the tabs, and with long names that wrap or are cut off.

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
- **PostgreSQL** — <https://www.postgresql.org/docs/17/>
- **nginx** — <https://nginx.org/en/docs/>
- **FIDE rating regulations** — <https://handbook.fide.com/chapter/B022022> (source of the K-factor schedule)
- **OWASP Password Storage Cheat Sheet** — <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html> (basis for choosing argon2)

### AI usage

AI assistants were used for these tasks:

| Task | Parts of the project |
|---|---|
| Explaining documentation, frameworks, and error messages | The whole project |
| Drafting code, which a team member then read and tested | Backend: login, users, friends, live games. Frontend: live online status, 404 page, logout in all tabs, login and registration checks |
| Writing automated tests | Tests for login, users, friends, the live connection, and the chess helpers |
| Finding and fixing bugs | Errors in the browser console, layout on tablets, the old board after a lost connection |
| Merging branches | Board, friends, and Elo branches |
| First translations of missing texts (DeepL) | German and Swedish |
| Checking this README against the code and the git history | `README.md` |

AI could make suggestions, but the team decided: in-memory live games, server-authoritative move validation, transaction-scoped rating updates, and single-worker deployment. No component was accepted without a team member reading and understanding it.

Every member is expected to be able to explain any part of the code they wrote during evaluation.