import { useEffect } from 'react'
import { socket, type PlayerStatus } from './socket'
import type { UserPublic } from './types'

// The same list, with one user's online status changed.
export function withStatus(users: UserPublic[], status: PlayerStatus): UserPublic[] {
  return users.map((user) => (user.id === status.user_id ? { ...user, online: status.online } : user))
}

// Calls onChange every time a player comes online or goes offline (the server's player_status event).
export function usePlayerStatus(onChange: (status: PlayerStatus) => void) {
  useEffect(() => {
    socket.on('player_status', onChange)
    return () => {
      socket.off('player_status', onChange)
    }
  }, [onChange])
}
