import { Navigate, Outlet } from 'react-router'
import { mayBeLoggedIn } from '../api/loggedInFlag'

// Stands in front of the pages that need a login (see App.tsx). If nobody logged in with this
// browser, go straight to the Log in page. Without this, the page would ask the server first,
// get a 401, and Chrome prints every 401 as an error in the console.
// It's only a hint, not security: the server still checks the login on every request.
export function LoggedInOnly() {
  return mayBeLoggedIn() ? <Outlet /> : <Navigate to="/" replace />
}
