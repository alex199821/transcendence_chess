import { setLoggedInFlag } from './loggedInFlag'
import { socket } from './socket'

// Log out on the server (it deletes the login cookie). Never fails: even if the server
// is not reachable, the caller should leave the logged-in pages afterwards.
export async function signOut(): Promise<void> {
  try {
    socket.disconnect()
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    // nothing to do: the page goes back to Log in anyway
  }
  setLoggedInFlag(false)
  // Close the live connection too. The server read the login cookie only once, when the
  // socket connected, so an open socket would still be the old user (bugs.md, bug 1).
  // The next connectSocket() after logging in opens a new one with the new cookie.
  socket.disconnect()
}
