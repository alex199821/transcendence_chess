import { io, type Socket } from 'socket.io-client'
import type { PieceColor } from '../chess/fen'
import type { PieceSet } from '../chess/pieceSet'

// The live connection to the game server (backend/app/sockets.py).
//
// ONE connection for the whole app: every page imports this same `socket`.
// autoConnect: false = don't connect yet. The server refuses users who are not logged in
// (it reads the login cookie), so a page calls connectSocket() after it checked the login.
// io() without an address = the same site the page came from, path /socket.io
// (in development Vite forwards it to Docker, see vite.config.ts).

// --- What the server sends (see state_of() and player_info() in the backend) ---

// piece_set: the piece design this player chose (pawn button). Optional: only once the server
// sends it. Missing = the classic set.
export type GamePlayer = { id: number; display_name: string; elo: number; piece_set?: PieceSet }

// The position after every move.
export type GameState = {
  game_id: number
  fen: string
  turn: PieceColor // whose move it is
  last_move: string | null // e.g. "e2e4", null before the first move
  check: boolean // the side to move is in check
}

// A game starts: who plays which color.
export type GameStarted = { game_id: number; white: GamePlayer; black: GamePlayer }

// Back in a running game (after opening the page or reconnecting): position + players.
export type GameResumed = GameState & { white: GamePlayer; black: GamePlayer }

// The game ended. result: "1-0" white won, "0-1" black won, "1/2-1/2" draw.
// termination: how it ended, e.g. "checkmate", "resignation", "abandoned", "stalemate".
export type GameOver = GameState & { result: string; termination: string; winner_id: number | null }

export type MoveRejected = { reason: 'not_in_game' | 'not_your_turn' | 'illegal_move' }

// Watching someone else's game: the whole game now (same shape as GameResumed).
export type Watching = GameResumed
export type WatchRejected = { reason: 'game_not_live' }

// A player came online or went offline (opened their first tab / closed their last one).
export type PlayerStatus = { user_id: number; online: boolean }

type ServerEvents = {
  game_started: (data: GameStarted) => void
  game_resumed: (data: GameResumed) => void
  game_state: (data: GameState) => void
  game_over: (data: GameOver) => void
  move_rejected: (data: MoveRejected) => void
  opponent_left: (data: { seconds: number }) => void
  opponent_back: () => void
  watching: (data: Watching) => void // answer to watch_game: we now follow this game
  watch_rejected: (data: WatchRejected) => void // answer to watch_game: the game is not running
  live_games_changed: () => void // a game started or ended (only sent to sockets in the lobby room)
  player_status: (data: PlayerStatus) => void // sent to everyone when a player comes online or goes offline
}

// --- What we send ---
type ClientEvents = {
  find_game: () => void // look for an opponent
  cancel_search: () => void // stop looking
  rejoin_game: (done: () => void) => void // "am I in a game?" The answer comes as game_resumed (or nothing)
  open_game_page: () => void // this tab shows the game page: we're (back) in our game
  close_game_page: () => void // this tab left the game page: the server starts the 60 s timer
  move: (uci: string) => void // e.g. "e2e4", "e7e8q" (pawn becomes a queen)
  resign: () => void
  watch_game: (gameId: number) => void // follow a running game: answer is watching or watch_rejected
  stop_watching: (gameId: number) => void
  join_lobby: () => void // from now on, send us live_games_changed
  leave_lobby: () => void
}

export const socket: Socket<ServerEvents, ClientEvents> = io({ autoConnect: false })

// active = connected, or still connecting. Checking only `connected` is not enough: a second
// connect() while the first is still connecting sends the server a second handshake.
export function connectSocket() {
  if (!socket.active) socket.connect()
}