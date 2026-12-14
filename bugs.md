# Bugs

## 1. Logout keeps the old connection

**Status:** open

After logging out and logging in as a different user in the same tab, you play as the old user. The old user also still shows as online.

**How to reproduce**

1. Log in as `alexander` and open the lobby.
2. Log out.
3. In the same tab, without reloading, log in as `auplisas`. The profile page correctly shows `auplisas`.
4. Click "Find a game" while a third user is searching in another browser.

**Expected:** the game starts as `auplisas`, and `alexander` is offline.

**Actual:** the game starts as `alexander`, and `alexander` is still online.

**Cause:** `signOut()` in [signOut.ts](frontend/src/api/signOut.ts) deletes the login cookie but never disconnects the socket. The server read the cookie once, when the socket connected, so it still treats this connection as `alexander`. After the next login, `connectSocket()` in [socket.ts](frontend/src/api/socket.ts) does nothing, because the socket is already connected.

**Video:** [watch the bug (70 s)](https://files.catbox.moe/w5imi7.mp4)

## 2. Some bad input crashes the request (500)

**Status:** open

Two kinds of bad input reach the database without being checked, and the server answers `500 Internal Server Error`. The subject requires all user input to be validated.

**How to reproduce**

Start the app and open these links in a browser. You don't need to log in. Open DevTools → Network first to see the status code.

| Input | Link | Expected | Actual |
|---|---|---|---|
| Normal id that doesn't exist | <https://localhost:8443/api/users/999999> | 404 | 404 (correct) |
| Id that is too big | <https://localhost:8443/api/users/99999999999> | 422 | **500** |
| Normal search | <https://localhost:8443/api/users?search=a> | 200 | 200 (correct) |
| Zero byte in the search | <https://localhost:8443/api/users?search=%00> | 422 | **500** |

The same crash happens with:

- `GET /api/users/99999999999/stats`
- `GET /api/games/99999999999`
- `POST /api/friends/requests` with `{"user_id": 99999999999}` (logged in)
- `GET /api/users/1/games?page=999999999999999999999` (if user 1 exists)

**Cause**

- **Too big:** the `id` columns are 32-bit integers, so the maximum is 2147483647. The API only checks that the value is a whole number, not that it fits. `2147483647` gives a normal 404, `2147483648` crashes.
- **Zero byte:** `%00` is the character `\0`. PostgreSQL can't store it in text, so the query fails.
