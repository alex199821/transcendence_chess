# Bugs
Ranked by severity, most severe first.

## Console errors
All are "Failed to load resource". The page itself works.
5. 401 when you log in with a wrong password.
6. 409 when you pick a name or email that is already taken (Register, Settings).

## Maybe
1. You can't invite a friend to a game. You can only add them as a friend.
2. The Resign question is the browser's own popup. It doesn't match the app's design.
3. Players can't offer a draw. Not required by the subject.
4. Accepting friend requests in find players

## Fixed
1. The console showed "Failed to load resource: 401" on the Privacy and Terms pages.
2. The game clock didn't work; it was removed.
3. Promotion is always queen; now properly select the piece you need - online match only - local and login are gimmick "no rules" and no backend validation (funny)
4. When a friend logs out, they still look online until you reload the page. -----> Sasha (auplisas)
5. In the lobby's "Live games" list, the move number and the "watching" count don't update - Remove the move count -----> Sasha (auplisas)
6. When you're logged in, you could still open the Log in page and log in again, even as a different user. Now it sends you to the lobby.
7. The opponent counted as "left the game" only when they closed the whole site. Now leaving the game page (to the lobby, profile...) counts too.
8. The console showed a 422 error on an illegal move in the local game.
9. The console showed a 401 error when you opened a logged-in page (lobby, friends, profile...) while logged out.
10. The console showed four 404 errors on the profile of a player who doesn't exist.
11. Searching for "%" in Find players showed a 422 error in the console and "Something went wrong", which stayed.
12. The console showed a 415 error when you uploaded a file that isn't a real picture.
