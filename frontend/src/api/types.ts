// The shapes of the data the backend sends, copied from backend/app/schemas.py.
// Keep them in sync when the backend changes.

export type UserPublic = {
  id: number
  display_name: string
  avatar_url: string
  elo: number
  online: boolean
}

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
