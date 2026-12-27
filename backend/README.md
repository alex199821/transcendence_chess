# Backend

The server side of our online chess game. It stores users and games in a database and answers the website's requests.

## Run it

From the project root (the folder above this one):

```bash
cp .env.example .env    # only the first time
make                    # builds and starts everything
```

In `.env`, set your own `POSTGRES_PASSWORD` and a `JWT_SECRET`, the key that signs login tokens. Make the key with `openssl rand -hex 32`; under 32 characters, the backend won't start. Already have a `.env`? Add the key like this:

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" >> .env
```

Then open:
- https://localhost:8443/api/health: should say `"status":"ok"`
- https://localhost:8443/api/docs: a list of every endpoint, where you can click "Try it out" to test them

Chrome will warn about the certificate. That's normal: we make our own certificate for localhost. Click "Advanced", then "Proceed".

## How a request travels

```
Browser ──HTTPS──▶ nginx ──▶ uvicorn ──▶ FastAPI (our code) ──▶ PostgreSQL
```

- **nginx** is the only door from outside. It handles HTTPS and passes `/api/...` requests to the backend.
- **uvicorn** is the program that runs our Python app and listens for requests.
- **FastAPI** is our code: it checks the request and sends an answer.
- **PostgreSQL** is the database.

Each one runs in its own Docker container. The backend and the database can't be reached directly from outside, only through nginx.

## Where things are

```
backend/
  Dockerfile           how the backend container is built
  entrypoint.sh        what runs when the container starts: update the database, then start the server
  requirements.txt     Python packages (exact versions)
  alembic/versions/    database change history (one file per change)
  app/
    main.py            creates the app and plugs in all the routes
    config.py          reads settings (like the database address) from environment variables
    db.py              connection to the database
    models.py          database tables, written as Python classes
    schemas.py         the shape of data going in and out (and the rules, e.g. password length)
    security.py        hashing passwords, signing and reading login tokens
    live_games.py      the games being played right now, and the chess helpers (whose turn, legal moves, endings)
    sockets.py         live game events over Socket.IO: matchmaking, moves, resign, reconnecting, spectators
    game/              the first chess engine prototype (kept for reference, not used any more)
    api/
      helpers.py       get_current_user(): "who is logged in?"; to_user_public, to_user_me
      routes/          the endpoints, one file per topic: auth, users, friends, games, chess, stats
```

## Why we did it this way

- **FastAPI**: the subject gives points for using a backend framework. FastAPI also checks all input for us and builds the /api/docs page automatically.
- **async (`async def` and `await`)**: the whole backend is one program. While one request waits for the database, it handles other requests. Never put slow blocking code (like `time.sleep`) in an `async def`, because it freezes everyone.
- **Only one worker (one process)**: live chess games are kept in memory. Two processes would each have their own separate copy of the games.
- **Live games in memory, finished games in the database**: the board of a game being played lives in live_games.py; only once a game ends is it written to games. In-memory boards can be read and updated with every move without a database round trip.
- **The server checks every move**: sockets are not just notifications. When a move arrives, sockets.py verifies it is the sender's turn and that the move is legal before pushing it to the board. A client cannot cheat by sending a move it is not allowed to make.
- **Local game uses the same rules**: the local two-player page asks the backend (`POST /api/chess/move`) to check each move, with the same function as the online game. Nothing is saved: no `games` row, no rating. That's why local and online reject the same moves.
- **Reconnecting is part of the game**: if a player closes the tab, the opponent is told (opponent_left) and a timer starts. If the player comes back in time (rejoin_game), they get the current board (game_resumed). If not, the game ends as abandoned in the opponent's favour. Leaving the game page (to the lobby, the profile) also counts as leaving: the browser sends open_game_page / close_game_page.
- **Ratings are updated in the same transaction that ends the game**: finish_game writes the result, the PGN, both players' new elos, and one rating_points row per player, then commits. A game cannot end without its rating history being written.
- **FIDE ELO**: K=40 for a player's first 30 finished games, K=20 after. Ratings move fast while a player's true strength is still being estimated, then settle.
- **Match history and stats are queries, not stored summaries**: the games table already stores players, result, termination, PGN and timestamps, so match history and a game's detail are SELECTs over games joined with users. rating_points is the only extra table stats needs; without it, plotting rating over time would not be possible.
- **SQLAlchemy and Alembic**: see the next section.

## SQLAlchemy and Alembic (how we use the database)

Our data lives in **PostgreSQL**, in four tables: `users`, `games`, `friendships` (friend requests and accepted friendships) and `rating_points` (one row per player per finished game, used for the Elo history chart). PostgreSQL only understands SQL. These two tools let us work with it from Python, and keep everyone's database the same.

In one sentence each:
- **SQLAlchemy** is how our code **reads and writes data** (add a user, find a user, ...).
- **Alembic** is how the **tables themselves** get created and changed (new table, new column, ...).

Both read the same Python classes in `app/models.py`.

### SQLAlchemy

SQLAlchemy is an **ORM**: it connects database tables to Python classes.

- One table = one class in `app/models.py`, and each field in the class is a column.
- One row in the table = one object of that class.

So instead of writing SQL text, we work with objects:

```python
# Without SQLAlchemy: SQL written as text
await conn.execute("INSERT INTO users (email, display_name) VALUES ($1, $2)", email, name)

# With SQLAlchemy: plain Python objects
session.add(User(email=email, display_name=name))
await session.commit()
```

Why we use it:
- The subject gives **1 point** for using an ORM.
- Your editor catches typos: `User.emial` is an error right away. Inside an SQL string, the same typo only fails when the code runs.
- Values are always passed in safely, so SQL injection is hard to do by accident.
- We can still write plain SQL when that's easier: `text("SELECT ...")`, like `/api/health` in `main.py` does.

Files: `app/db.py` (the connection to the database) and `app/models.py` (the tables).

### Alembic

Our tables will change many times while we build the project: a new table for games, a new column, and so on. Alembic saves each change as a small file in `alembic/versions/`, called a **migration**. It's like a git commit, but for the table structure.

How it works:
- Each migration file has `upgrade()` (make the change) and `downgrade()` (undo it).
- Each migration points to the one before it, so together they form a chain: 1st → 2nd → 3rd...
- The database stores the ID of the last migration it ran, in a tiny table called `alembic_version`.
- `alembic upgrade head` runs every migration the database doesn't have yet. Our backend does this **automatically every time it starts** (see `entrypoint.sh`).

Why we use it:
- Everyone's database ends up with exactly the same tables, just by running `make`: yours, your teammates', and the evaluator's fresh copy.
- Existing data is kept. A migration changes the table instead of deleting it and making a new one.
- We don't write migration files by hand. Alembic compares `app/models.py` with the real database and writes the file for us. We only read it to check it.

Files: `alembic/env.py` (tells Alembic where the database is and where our table classes are) and `alembic/versions/` (the migrations).

To change a table, follow "Changing the database tables" below.

## Changing the database tables

1. Edit the classes in `app/models.py`.
2. Run `make` so the container gets your new code.
3. Create a change file (a "migration") inside the container:
   ```bash
   docker compose exec -u root backend alembic revision --autogenerate -m "describe your change"
   ```
4. Copy the new file from the container into your folder:
   ```bash
   docker compose cp backend:/app/alembic/versions/. backend/alembic/versions/
   ```
5. Open the new file in `alembic/versions/` and check that it does what you expect.
6. Run `make` again. The backend applies the change automatically when it starts.
7. Commit the new file together with your `models.py` change.

## Useful commands

| What | Command |
|---|---|
| Start / rebuild everything (run it after every code change) | `make`/`make re` |
| Stop everything | `make down` |
| Delete everything, including the database data | `make clean` |
| Restart only the backend (doesn't load code changes, use `make` for that) | `docker compose restart backend` |
| See backend errors | `docker compose logs backend --tail 20` |
| Look inside the database | `docker compose exec db psql -U chess` (use the user from `.env`) |
| Run the tests | `docker compose exec backend pytest -v` |

**The website shows "502 Bad Gateway"?** The backend crashed. Run the logs command above: the last line says why, usually a typo or a wrong import.

## Backend status

The backend is complete for the mandatory scope of the project. The four tables (`users`, `games`, `friendships`, `rating_points`) are in place, every endpoint below is backed by real database queries, the Socket.IO layer handles live games end to end (matchmaking, moves, endings, spectators, reconnection, live online status), the local two-player game is checked by the server, and the pytest suite runs clean.

Planned and bonus modules (AI opponent, tournament system, OAuth via Google) are not implemented. They are listed as planned modules in the project root `README.md` and are not required for the 14-point minimum.

## HTTP endpoints

Every endpoint below is under `/api`. Login is only needed where marked; the rest work for anyone. A full interactive reference with request and response schemas is served by FastAPI at `/api/docs` while the app is running.

| Method | Path | Login needed | What it does |
|---|---|---|---|
| GET | `/api/health` | no | Server and database are up |
| POST | `/api/auth/register` | no | Create an account. Logs in and sets the login cookie |
| POST | `/api/auth/login` | no | Log in with email and password. Sets the login cookie |
| POST | `/api/auth/logout` | no | Delete the login cookie |
| GET | `/api/auth/me` | no | Who is logged in. `null` if nobody is |
| GET | `/api/users?search=&id=` | no | Search users by display name and/or id (list, 20 results, sorted by name). Both filters are optional; with both, a user must match both. An `id` that fits no user gives an empty list, not a 404 |
| GET | `/api/users/{id}` | no | One user's public profile |
| PATCH | `/api/users/me` | yes | Change your display name |
| POST | `/api/users/me/avatar` | yes | Upload a PNG or JPEG avatar (2 MB) |
| GET | `/api/friends` | yes | My friends, incoming requests, outgoing requests |
| POST | `/api/friends/requests` | yes | Ask someone to be friends |
| POST | `/api/friends/requests/{id}/accept` | yes | Accept a request I received |
| DELETE | `/api/friends/requests/{id}` | yes | Decline a request I received, or cancel one I sent |
| DELETE | `/api/friends/{id}` | yes | Remove a friend |
| GET | `/api/games/live` | no | Games being played right now |
| GET | `/api/games/{id}` | no | One finished game with its PGN (for replay) |
| GET | `/api/users/{id}/games?page=N` | no | A player's finished games, newest first, 20 per page |
| GET | `/api/users/{id}/stats` | no | Wins, losses, draws, current Elo, rating history |
| GET | `/api/users/{id}/achievements` | no | All achievements, locked and unlocked |
| GET | `/api/leaderboard` | no | Top 20 players by Elo (tied on wins, then id) |
| POST | `/api/chess/move` | yes | Check one chess move without saving a game (used by the local game). Body `{fen, uci}`. Returns `{fen, turn, check, result, termination}` — the new position, whose turn it is, whether the side to move is in check, and (only if the game ended) the result and how it ended |

## Tests

The automatic tests are in `tests/`:
- Each `test_*.py` file checks one part:
  - `test_auth.py`: register, login, logout, bad tokens
  - `test_users.py`: searching users, one user's public profile, online status, changing your display name, avatar upload
  - `test_friends.py`: friend requests (send, accept, decline, cancel), removing friends, friends' online status
  - `test_sockets.py`: connecting, online status, matchmaking, moves, game endings, reconnection, spectators, lobby updates
  - `test_live_games.py`: chess helpers (whose turn, legal moves, game endings, PGN)
  - `test_elo.py`: expected score, K-factor, draw between unequal ratings
  - `test_stats.py`: match history, user stats, achievements
  - `test_leaderboard.py`: leaderboard ordering, tie-break, top-20 limit
  - `test_input_validation.py`: ids that are too big or not numbers, search text, page numbers, friend-request bodies
  - `test_health.py`: the server and database are up
- `configuration_tests.py` is the shared setup: the test database and the `client` fake browser. `pytest.ini` tells pytest to load it.

Run them while the app is running. Run `make` first so the tests use your latest code:

```bash
docker compose exec backend pytest -v
```

Every test should say `PASSED`.

- Tests use their own database, `chess_test`. It's created automatically and emptied before each test, so your real data is never touched.
- Run one file: `docker compose exec backend pytest -v tests/test_auth.py`
- Run one test by name: `docker compose exec backend pytest -v -k test_logout`
- To add a test, write a function whose name starts with `test_` in a `test_*.py` file. Give it a `client` parameter to get a fake browser that keeps cookies like a real one.

## Live events (Socket.IO)

Connect to `/socket.io` while logged in; the login cookie is sent automatically.

| Direction | Event | Data |
|---|---|---|
| browser → server | `find_game` | nothing. Wait for an opponent |
| browser → server | `cancel_search` | nothing. Stop waiting |
| server → browser | `game_started` | `{game_id, white: {id, display_name, elo}, black: {...}}`. Your color: compare your id with `white.id` |
| browser → server | `move` | `"e2e4"` (from + to square; `"e7e8q"` = promote to a queen) |
| server → browser | `game_state` | `{game_id, fen, turn: "white"/"black", last_move, check}`. After every move, to both players. `check` is true when the side to move is in check |
| server → browser | `move_rejected` | `{reason}`, only to you: `not_your_turn`, `illegal_move`, `not_in_game` (see "Error codes") |
| browser → server | `resign` | nothing. You lose |
| browser → server | `rejoin_game` | nothing. Send it after every (re)connect: "am I in a game?" |
| server → browser | `game_resumed` | Same as `game_state` plus `{white, black}`. Only if you are in a game |
| browser → server | `open_game_page` | nothing. Sent when the game page opens: from then on, the game counts as visible |
| browser → server | `close_game_page` | nothing. Sent when the game page closes: if no other tab shows the game, the 60-second timer starts |
| server → browser | `opponent_left` | `{seconds: N}`. Your opponent left the game; if they don't come back in time, you win (`termination: "abandoned"`). `N` is the number of seconds left: 60 on the first notice, less when sent again after `rejoin_game` (reload or reconnect) |
| server → browser | `opponent_back` | nothing. Your opponent came back in time |
| server → browser | `player_status` | `{user_id, online}` — a player came online or went offline. Broadcast to every connected client; the pages ignore players they don't care about |
| browser → server | `watch_game` | `game_id` (a number). Watch a running game |
| server → browser | `watching` | Same as `game_resumed`. After it you get every `game_state` and the `game_over` of that game |
| server → browser | `watch_rejected` | `{reason}`: `game_not_live`. That game is not being played |
| browser → server | `stop_watching` | `game_id`. Closing the tab also stops it |
| browser → server | `join_lobby` / `leave_lobby` | nothing. Send it while your page shows the list of live games |
| server → browser | `live_games_changed` | nothing. Only to the lobby: a game started or ended, so reload `GET /api/games/live` |
| server → browser | `game_over` | Same as `game_state` plus `{result: "1-0"/"0-1"/"1/2-1/2", termination, winner_id}`. To both players, instead of the last `game_state`. `winner_id` is `null` for a draw. `termination`: `checkmate`, `stalemate`, `insufficient_material`, `threefold_repetition`, `fifty_moves`, `resignation`, ... |

## Error codes

The backend never sends error sentences, only short fixed codes. The frontend shows the text for each code in the user's language.

- "No" in normal use (a wrong password, a name that is taken): status 200 with `{"error": "<code>"}`. Chrome prints every 4xx answer as a red error in the console, and a page can't hide that.
- HTTP errors, for requests the pages never send: `{"detail": "<code>"}`
- Socket.IO: `{"reason": "<code>"}` in `move_rejected` and `watch_rejected`. A refused connection arrives as `connect_error`, with the code in `err.message`.

| Code | Sent by | When |
|---|---|---|
| `email_taken` | 200, `POST /api/auth/register` | Someone already registered with this email |
| `display_name_taken` | 200, `POST /api/auth/register`, `PATCH /api/users/me` | Someone already uses this display name |
| `wrong_credentials` | 200, `POST /api/auth/login` | Wrong email or password |
| `not_logged_in` | 401, every endpoint that needs login; socket `connect_error` | No login cookie, or it's invalid or expired |
| `not_in_game` | `move_rejected` | You sent a move but you aren't playing |
| `not_your_turn` | `move_rejected` | It's your opponent's move |
| `illegal_move` | `move_rejected`; 422, `POST /api/chess/move` | That move isn't allowed |
| `invalid_fen` | 422, `POST /api/chess/move` | The `fen` field is not a valid chess position |
| `game_not_live` | `watch_rejected` | That game has ended or doesn't exist |
| `game_not_found` | 404, `GET /api/games/{id}` | No game with this id, or the game is still being played |
| `invalid_search` | 422, `GET /api/users?search=` | The search text contains characters that no display name can contain |
| `user_not_found` | 404, `GET /api/users/{id}`, `GET /api/users/{id}/games`, `GET /api/users/{id}/stats`, `GET /api/users/{id}/achievements`, `POST /api/friends/requests` | No user with this id |
| `cannot_add_yourself` | 400, `POST /api/friends/requests` | You sent a friend request to yourself |
| `friend_request_exists` | 200, `POST /api/friends/requests` | One of you already asked the other. If they asked you, accept their request instead |
| `already_friends` | 200, `POST /api/friends/requests` | You two are already friends |
| `friend_request_not_found` | 200 (404 for an impossible id), `POST /api/friends/requests/{id}/accept`, `DELETE /api/friends/requests/{id}` | No such pending request, or it isn't yours to accept or delete |
| `not_friends` | 200, `DELETE /api/friends/{user_id}` | You aren't friends with this user |
| `avatar_too_large` | 413, `POST /api/users/me/avatar` | The picture is bigger than 2 MB. Above 5 MB nginx already refuses it with its own 413 page, so check the size in the frontend first |
| `avatar_wrong_type` | 415, `POST /api/users/me/avatar` | The file isn't a PNG or JPEG (checked from its content, not its name) |

Form errors (422) come from FastAPI's checks and already have a code and the field name: `{"detail": [{"type": "string_pattern_mismatch", "loc": ["body", "display_name"], ...}]}`. The frontend checks the same rules before sending, so users normally never see them.
```