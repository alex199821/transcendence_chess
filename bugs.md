# Bugs
Ranked by severity, most severe first.

1. When you're logged in, you can still open the Log in page and log in again, even as a different user. The page should send you to the lobby instead.
3. If your opponent leaves, you see "Your opponent left the game. They have 60 s to come back." If you then leave too and come back, the page says "Your opponent is thinking…", although they are still gone. Then you suddenly win. After you come back, the page should still show that the opponent left and how many seconds they have left.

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
7. The opponent counted as "left the game" only when they closed the whole site. Now leaving the game page (to the lobby, profile...) counts too.
