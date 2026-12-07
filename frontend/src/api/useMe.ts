import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { UserPublic } from './types'

// Who is logged in, for pages that need it (header avatar, "You" in lists).
// null while loading or if the server is not reachable. Not logged in: back to the Login page.
export function useMe(): UserPublic | null {
  const [me, setMe] = useState<UserPublic | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.status === 401) navigate('/')
        else if (response.ok && active) setMe(await response.json())
      })
      .catch(() => {}) // server not reachable: the page shows its own error
    return () => {
      active = false
    }
  }, [navigate])

  return me
}
