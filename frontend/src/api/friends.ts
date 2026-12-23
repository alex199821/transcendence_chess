import type { FriendsOverview } from './types'

// How I am connected to another player, from my friends overview (GET /api/friends).
export type Connection = 'friend' | 'sent' | 'received' | 'none'

export function connectionWith(overview: FriendsOverview | null, playerId: number): Connection {
  if (overview?.friends.some((friend) => friend.id === playerId)) return 'friend'
  if (overview?.outgoing.some((request) => request.to_user.id === playerId)) return 'sent'
  if (overview?.incoming.some((request) => request.from_user.id === playerId)) return 'received'
  return 'none'
}

// Ask a player to be my friend. Resolves to false when that didn't work.
// Already friends or already asked (they asked me meanwhile, or I did in another tab) counts as
// worked: the server answers 200 with { error: … }, and reloading the overview shows how it is.
export async function sendFriendRequest(playerId: number): Promise<boolean> {
  const response = await fetch('/api/friends/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: playerId }),
  })
  return response.ok
}
