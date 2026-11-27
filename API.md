# API reference for frontend developers

Everything the frontend can ask the backend for, and how to play chess through it.

## Where to see every API

| What | Where |
| --- | --- |
| Every REST endpoint, with request and response shapes and a "Try it out" button | https://localhost:8443/api/docs (run `make` first) |
| The same list as JSON (machine-readable) | https://localhost:8443/api/openapi.json |
| Socket.IO events (moves, finding a game, watching) | Not in `/api/docs`. They are listed in this file, under [Live events](#live-events-socketio) |
| The code itself | `backend/app/api/routes/` (REST) and `backend/app/sockets.py` (live events) |

In `/api/docs`, run `POST /api/auth/login` (or `register`) with "Try it out" first. The browser keeps the login cookie, so the other endpoints work there afterwards.

## Basics

- **One address.** The frontend calls relative paths (`/api/...`, `/socket.io`). It runs on the same site as the backend, https://localhost:8443.
- **Login is a cookie.** Register and login set an `access_token` cookie that JavaScript cannot read. The browser sends it by itself with every request and with the socket connection. The frontend never stores a token.
- **Am I logged in?** `GET /api/auth/me` returns the user, or `401` if not logged in.
- **Dates** are ISO 8601 strings, e.g. `"2026-11-13T18:20:00Z"`.
- **Errors** come back as `{"detail": "message"}`, e.g. `{"detail": "User not found"}`. Invalid input (`422`) gives a list instead: `{"detail": [{"loc": ["body", "password"], "msg": "..."}]}`.
- **Fake data.** Endpoints marked "fake" have their final URL and data shape but return made-up data for now, and save nothing. Build against them; they will become real without changing shape.

A small helper for every REST call:

```ts
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return undefined as T // "No Content": success with no body
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : `Error ${res.status}`)
  return data as T
}

// e.g. const me = await api<UserMe>('/auth/me')
// e.g. await api('/friends/requests', 'POST', { user_id: 3 })
```

## Data shapes

What the endpoints and events return, written as TypeScript types:

```ts
// ----- users -----
type UserPublic = {
  id: number
  display_name: string
  avatar_url: string        // a path on our site, e.g. "/avatars/default.png"
  elo: number
  online: boolean
}
type UserMe = UserPublic & {  // only about yourself
  email: string
  totp_enabled: boolean
  created_at: string
}

// ----- friends -----
type FriendRequest = { id: number; from_user: UserPublic; to_user: UserPublic; created_at: string }
type FriendsOverview = {
  friends: UserPublic[]
  incoming: FriendRequest[] // people who want to be your friend
  outgoing: FriendRequest[] // people you asked, still waiting
}

// ----- games -----
type Result = '1-0' | '0-1' | '1/2-1/2' // white won | black won | draw
type LiveGame = {
  id: number
  white: UserPublic
  black: UserPublic
  started_at: string
  move_count: number
  spectators: number      // how many people are watching
}
type GameSummary = {      // one line of match history
  id: number
  white: UserPublic
  black: UserPublic
  result: Result
  termination: string     // how it ended, see "The game ends"
  ended_at: string
}
type GameDetail = GameSummary & {
  started_at: string
  pgn: string             // all moves, e.g. "1. e4 e5 2. Nf3 Nc6 1-0"
}

// ----- stats -----
type UserStats = {
  wins: number
  losses: number
  draws: number
  elo: number
  rating_history: { date: string; elo: number }[] // oldest first: one point per game, for a chart
}
type Achievement = {
  code: string            // fixed short name, e.g. "first_win"
  name: string
  description: string
  unlocked_at: string | null // null = still locked
}
type LeaderboardEntry = { rank: number; user: UserPublic; wins: number; losses: number; draws: number }

// ----- live events (Socket.IO) -----
type Player = { id: number; display_name: string; elo: number }
type GameStarted = { game_id: number; white: Player; black: Player }
type BoardState = {
  game_id: number
  fen: string                 // the whole board as one string, see "Drawing the board"
  turn: 'white' | 'black'     // who must move now
  last_move: string | null    // e.g. "e2e4", to highlight 2 squares; null before the first move
}
type GameInfo = BoardState & { white: Player; black: Player } // game_resumed, watching
type GameOver = BoardState & { result: Result; termination: string; winner_id: number | null } // null = draw
```

## REST endpoints

"Login" = needs the login cookie, otherwise `401 "Not logged in"`. "Fake" = returns made-up data for now.

### Login and account

| Method and path | Login | Send | Get back | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/auth/register` | no | `{email, display_name, password}` | `201` `UserMe`, and you are logged in | `409` "Email is already taken" / "Display name is already taken", `422` invalid input |
| `POST /api/auth/login` | no | `{email, password}` | `UserMe`, and you are logged in | `401` "Wrong email or password" |
| `POST /api/auth/logout` | no | nothing | `204`, the cookie is deleted | none |
| `GET /api/auth/me` | yes | nothing | `UserMe` | `401` |

Input rules (check them in the form too):
- `display_name`: 3–20 characters: letters, digits, `_` or `-`.
- `password`: 8–128 characters, at least one letter and one digit.
- `email`: a valid email address.

The server rejects unknown fields in what you send, so send only the fields listed above.

### Users (fake)

| Method and path | Login | Send | Get back | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/users?search=ali` | no | `search`: part of a name, max 20 characters | `UserPublic[]` | none |
| `GET /api/users/{id}` | no | nothing | `UserPublic` | `404` "User not found" |
| `PATCH /api/users/me` | yes | `{display_name}` | `UserMe`, updated | `422` invalid name |

### Friends (fake)

| Method and path | Login | Send | Get back | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/friends` | yes | nothing | `FriendsOverview` (friends + requests in one call) | none |
| `POST /api/friends/requests` | yes | `{user_id}` | `201` `FriendRequest` | `400` "You can't add yourself", `404` "User not found" |
| `POST /api/friends/requests/{request_id}/accept` | yes | nothing | `UserPublic`, your new friend | `404` "Friend request not found" |
| `DELETE /api/friends/requests/{request_id}` | yes | nothing | `204`. Declines a request you got, or cancels one you sent | `404` "Friend request not found" |
| `DELETE /api/friends/{user_id}` | yes | nothing | `204`, no longer friends | `404` "Not your friend" |

### Games and stats

| Method and path | Login | Real? | Get back | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/games/live` | no | real | `LiveGame[]`, games being played now, oldest first | none |
| `GET /api/games/{id}` | no | fake | `GameDetail`, one finished game with all its moves | `404` "Game not found" |
| `GET /api/users/{id}/games?page=1` | no | fake | `GameSummary[]`, newest first, 20 per page (`page` starts at 1) | `404` "User not found" |
| `GET /api/users/{id}/stats` | no | fake | `UserStats` | `404` "User not found" |
| `GET /api/users/{id}/achievements` | no | fake | `Achievement[]`, all of them, locked ones too | `404` "User not found" |
| `GET /api/leaderboard` | no | fake | `LeaderboardEntry[]`, best first | none |
| `GET /api/health` | no | real | `{status, database, postgres}`, to check the server is up | none |

To replay a finished game, load its `pgn` into chess.js (`chess.loadPgn(game.pgn)`) and step through `chess.history()`.

### Not built yet

- Avatar upload
- Log in with 42
- Challenge a friend (new socket events)
- Draw offers (see [Draw offers](#draw-offers-not-built-yet))

## Live events (Socket.IO)

Everything during a game goes over one live connection, with the `socket.io-client` package. You **send** events with `socket.emit(name, data)` and **receive** them with `socket.on(name, handler)`.

### Connecting

```ts
import { io } from 'socket.io-client'

const socket = io() // same site, path /socket.io. No token: the browser sends the login cookie

socket.on('connect', () => {
  socket.emit('rejoin_game') // after EVERY (re)connect: "am I in a game?"
})
socket.on('connect_error', (err) => console.log(err.message)) // "Not logged in" if there's no cookie
```

- **Connect only after login.** The cookie is checked once, when the connection opens. After logout, call `socket.disconnect()`. After a new login, connect again.
- **Open one socket per tab and share it** (e.g. a React context) between all pages.
- **Events reach all your tabs.** With two tabs open, both get `game_started`, `game_state` and so on.
- **After a reconnect, the server has forgotten what this tab was following.** Send `rejoin_game` again, plus `join_lobby` or `watch_game` if that page is open.

### Finding a game

| Direction | Event | Data |
| --- | --- | --- |
| you send | `find_game` | nothing. Wait for an opponent. Ignored if you are already waiting or playing |
| you send | `cancel_search` | nothing. Stop waiting. Closing the site also stops it |
| you get | `game_started` | `GameStarted`, sent to both players. Colours are random |

```ts
socket.emit('find_game')

socket.on('game_started', (g: GameStarted) => {
  const myColor = g.white.id === me.id ? 'white' : 'black' // me = the UserMe from /api/auth/me
  // game_started has no board: start from the normal start position, white to move
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
})
```

### Moving pieces

A move is a short text: **from-square + to-square**. Squares are a file `a`–`h` plus a rank `1`–`8`.

| Move | Text you send |
| --- | --- |
| Pawn from e2 to e4 | `"e2e4"` |
| Knight from g1 to f3 | `"g1f3"` |
| Castling | the king's move: `"e1g1"` (white, short), `"e1c1"` (white, long), `"e8g8"`, `"e8c8"` |
| En passant | the pawn's move, e.g. `"e5d6"` |
| Promotion | add the new piece: `q` queen, `r` rook, `b` bishop, `n` knight. `"e7e8q"` |

| Direction | Event | Data |
| --- | --- | --- |
| you send | `move` | the move text, e.g. `"e2e4"` |
| you get | `game_state` | `BoardState`. After every legal move, to both players and everyone watching |
| you get | `move_rejected` | `{reason}`, only to you: `"Not your turn"`, `"Illegal move"` or `"You are not in a game"`. The board did not change |

```ts
// The user clicked a piece on `from`, then a square `to`:
function sendMove(from: string, to: string, promotion = 'q') {
  const piece = chess.get(from)            // chess = new Chess(currentFen), see below
  const lastRank = to[1] === '8' || to[1] === '1'
  const uci = from + to + (piece?.type === 'p' && lastRank ? promotion : '')
  socket.emit('move', uci)
}

socket.on('game_state', (s: BoardState) => {
  if (s.game_id !== myGameId) return       // could be a game you are only watching
  setFen(s.fen)                            // draw the new board
  setLastMove(s.last_move)                 // highlight its 2 squares
  setTurn(s.turn)
})

socket.on('move_rejected', ({ reason }) => showMessage(reason))
```

**The server is the judge.** It checks that the game is yours, that it's your turn and that the move is legal. Draw the board only from the `fen` the server sends. Don't keep a piece where the user dropped it until `game_state` confirms it.

### Drawing the board (and showing legal moves)

`fen` is the whole position as one string. For example, the start is `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1`: the 8 ranks from 8 down to 1, uppercase = white, lowercase = black, a digit = that many empty squares.

You don't need to parse it yourself. The `chess.js` package does it:

```ts
import { Chess } from 'chess.js'

const chess = new Chess(fen)
chess.board()       // 8 rows (rank 8 first), each 8 squares: null or {square: 'e2', type: 'p', color: 'w'}
chess.get('e2')     // {type: 'p', color: 'w'}, or undefined if the square is empty
chess.moves({ square: 'e2', verbose: true }).map((m) => m.to) // ['e3', 'e4']: squares to highlight
chess.inCheck()     // true if the side to move is in check
```

Showing legal moves with chess.js is only for the user's comfort. The server still decides.

Show the board from the player's side: flip it when `myColor === 'black'`.

### The game ends

| Direction | Event | Data |
| --- | --- | --- |
| you send | `resign` | nothing. You lose |
| you get | `game_over` | `GameOver`, to both players and everyone watching. It replaces the last `game_state`: its `fen` already shows the final move |

`termination` says how it ended:

| `termination` | Meaning | `result` |
| --- | --- | --- |
| `checkmate` | checkmate | `1-0` or `0-1` |
| `resignation` | a player resigned | `1-0` or `0-1` |
| `abandoned` | a player left and did not come back within 60 s | `1-0` or `0-1` |
| `stalemate` | the side to move has no legal move and is not in check | `1/2-1/2` |
| `insufficient_material` | nobody has enough pieces left to checkmate | `1/2-1/2` |
| `threefold_repetition` | the same position 3 times | `1/2-1/2` |
| `fifty_moves` | 50 moves each with no capture and no pawn move | `1/2-1/2` |

`winner_id` is the winner's user id, or `null` for a draw. The result is saved to the database, so it shows up in match history.

### Leaving and coming back

A player "leaves" when their last tab closes or loses its connection. They then have **60 s** to come back.

| Direction | Event | Data |
| --- | --- | --- |
| you send | `rejoin_game` | nothing. Send it after every (re)connect |
| you get | `game_resumed` | `GameInfo`, only if you are in a game: the whole game, to draw it again |
| you get | `opponent_left` | `{seconds: 60}`. Show a countdown: if they don't come back, you win |
| you get | `opponent_back` | nothing. Hide the countdown |

If the opponent does not come back in time, you get `game_over` with `termination: "abandoned"`.

### Watching a game

| Direction | Event | Data |
| --- | --- | --- |
| you send | `watch_game` | the game id, **as a number** (`Number(params.id)`, not the text from the URL) |
| you get | `watching` | `GameInfo`: the whole game. After it you get every `game_state` and the `game_over` of that game |
| you get | `watch_rejected` | `{reason}`: "This game is not being played" |
| you send | `stop_watching` | the game id. Send it when the user leaves the page |

Spectators get the same `game_state` and `game_over` as the players. Show the board without buttons.

### The live games list

| Direction | Event | Data |
| --- | --- | --- |
| you send | `join_lobby` | nothing. Send it while the list is on screen |
| you send | `leave_lobby` | nothing. Send it when the user leaves the page |
| you get | `live_games_changed` | nothing. A game started or ended: load `GET /api/games/live` again |

```ts
useEffect(() => {
  const load = () => api<LiveGame[]>('/games/live').then(setGames)
  load()
  socket.emit('join_lobby')
  socket.on('live_games_changed', load)
  return () => {
    socket.off('live_games_changed', load)
    socket.emit('leave_lobby')
  }
}, [])
```

### Draw offers (not built yet)

These events are planned. Don't use them until the backend has them:

| Direction | Event | Data |
| --- | --- | --- |
| you send | `offer_draw` | nothing. If your opponent already offered one, it's a draw right away |
| you send | `accept_draw` / `decline_draw` | nothing. Answer your opponent's offer. Making a move instead also says no |
| you get | `game_state` | gets one more field, `draw_offered_by`: the id of the player offering a draw, or `null` |

A draw by agreement ends with `game_over`, `termination: "agreement"`, `result: "1/2-1/2"`.
