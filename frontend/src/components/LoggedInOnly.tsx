import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import { mayBeLoggedIn, setLoggedInFlag } from '../api/loggedInFlag'
import type { UserMe } from '../api/types'

// Stands in front of the pages that need a login (see App.tsx). It asks the server once who is
// logged in, before it shows the first of these pages. Nobody: go to the Log in page. Without
// this, a page would ask for things that need a login (e.g. the friends list) and get a 401,
// and Chrome prints every 401 as an error in the console.
// It's not the security: the server still checks the login on every request.
export function LoggedInOnly() {
  // null = still asking the server
  const [loggedIn, setLoggedIn] = useState<boolean | null>(() => (mayBeLoggedIn() ? null : false))

  useEffect(() => {
    if (loggedIn !== null) return
    async function ask() {
      try {
        const response = await fetch('/api/auth/me')
        const me: UserMe | null | undefined = response.ok ? await response.json() : undefined
        if (me === null) {
          setLoggedInFlag(false) // e.g. the login expired
          setLoggedIn(false)
          return
        }
      } catch {
        // server not reachable: show the page, it has its own message for that
      }
      setLoggedIn(true)
    }
    ask()
  }, [loggedIn])

  if (loggedIn === null) return null
  return loggedIn ? <Outlet /> : <Navigate to="/" replace />
}
