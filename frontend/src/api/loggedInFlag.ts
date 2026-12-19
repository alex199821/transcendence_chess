// Remembers in this browser (localStorage) that someone logged in. We can't read the login
// cookie itself (HttpOnly, for security). Pages that anyone may read (Privacy, Terms) use it
// to ask the server "who am I?" only if that makes sense: for visitors the answer is always
// 401, which the browser shows as an error in the console.
// It's only a hint: the server decides who is really logged in.

const STORAGE_KEY = 'logged-in'

export function setLoggedInFlag(loggedIn: boolean): void {
  try {
    if (loggedIn) localStorage.setItem(STORAGE_KEY, 'yes')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // the browser blocks storage: mayBeLoggedIn() then always says yes
  }
}

export function mayBeLoggedIn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return true // we can't know: better ask the server
  }
}
