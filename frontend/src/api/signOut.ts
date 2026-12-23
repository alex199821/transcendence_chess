import { setLoggedInFlag } from './loggedInFlag'
import { socket } from './socket'

// Tells the other tabs of this browser that we logged out. Each tab has its own live connection,
// so without this the others would stay connected: still online, and still able to play.
const logoutChannel = new BroadcastChannel('logout')

// Another tab logged out: close our connection too and go to the Log in page.
logoutChannel.onmessage = () => {
  socket.disconnect()
  if (window.location.pathname !== '/') window.location.assign('/')
}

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
  logoutChannel.postMessage('logout') // last, when the login cookie is already deleted
}
