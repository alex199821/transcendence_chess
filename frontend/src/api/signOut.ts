// Log out on the server (it deletes the login cookie). Never fails: even if the server
// is not reachable, the caller should leave the logged-in pages afterwards.
export async function signOut(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    // nothing to do: the page goes back to Log in anyway
  }
}
