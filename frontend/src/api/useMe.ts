import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { mayBeLoggedIn, setLoggedInFlag } from './loggedInFlag'
import { connectSocket } from './socket'
import type { UserMe } from './types'

// Who is logged in, for pages that need it (header avatar, "You" in lists).
// null while loading or if the server is not reachable. Not logged in: back to the Login page,
// unless `optional` (pages anyone may read, like the Privacy Policy): then it just stays null,
// and we don't even ask the server if nobody logged in with this browser.
export function useMe({ optional = false } = {}): UserMe | null {
  const [me, setMe] = useState<UserMe | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (optional && !mayBeLoggedIn()) return
    let active = true
    fetch('/api/auth/me')
      .then(async (response) => {
        if (!response.ok) return
        const user: UserMe | null = await response.json()
        if (user === null) {
          setLoggedInFlag(false) // nobody is logged in (any more), e.g. the login expired
          if (!optional) navigate('/')
        } else {
          setLoggedInFlag(true)
          connectSocket() // logged in: open the live connection, so friends see me online on every page
          if (active) setMe(user)
        }
      })
      .catch(() => {}) // server not reachable: the page shows its own error
    return () => {
      active = false
    }
  }, [navigate, optional])

  return me
}
