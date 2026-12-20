// The shapes of the data the backend sends, copied from backend/app/schemas.py.
// Keep them in sync when the backend changes.

export type UserPublic = {
  id: number
  display_name: string
  avatar_url: string
  elo: number
  online: boolean
}

// What I see about myself (GET /api/auth/me): the public part plus private fields.
export type UserMe = UserPublic & { email: string; created_at: string }

export type LiveGame = {
  id: number
  white: UserPublic
  black: UserPublic
  started_at: string
  move_count: number
  spectators: number
}

export type GameSummary = {
  id: number
  white: UserPublic
  black: UserPublic
  result: '1-0' | '0-1' | '1/2-1/2'
  termination: string
  ended_at: string
}

export type FriendRequest = { id: number; from_user: UserPublic; to_user: UserPublic; created_at: string }
export type FriendsOverview = { friends: UserPublic[]; incoming: FriendRequest[]; outgoing: FriendRequest[] }

export type LeaderboardEntry = { rank: number; user: UserPublic; wins: number; losses: number; draws: number }

export type RatingPoint = { date: string; elo: number }
export type UserStats = { wins: number; losses: number; draws: number; elo: number; rating_history: RatingPoint[] }

// unlocked_at: null = not unlocked yet. `code` is fixed (e.g. "first_win"); name and description are English.
export type Achievement = { code: string; name: string; description: string; unlocked_at: string | null }

export type ChessMoveResult = {
  fen: string
  turn: 'white' | 'black'
  check: boolean
  result: '1-0' | '0-1' | '1/2-1/2' | null
  termination: string | null
}