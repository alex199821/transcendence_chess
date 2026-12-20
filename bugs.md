# Bugs

Ranked by severity, most severe first.

1. When you're logged in, you can still open the Log in page and log in again, even as a different user. The page should send you to the lobby instead.
2. When a friend logs out, they still look online until you reload the page.
3. If your opponent leaves, you see "Your opponent left the game. They have 60 s to come back." If you then leave too and come back, the page says "Your opponent is thinking…", although they are still gone. Then you suddenly win. After you come back, the page should still show that the opponent left and how many seconds they have left.
4. You can't invite a friend to a game. You can only add them as a friend.
5. In the lobby's "Live games" list, the move number and the "watching" count don't update. They change only when you reload the page or when a game starts or ends.
6. You can watch your own game as a spectator. Your own game in the "Live games" list should say "Back to game" instead of "Watch", and the server should not let a player watch their own game.
7. The Resign question is the browser's own popup. It doesn't match the app's design.
8. Players can't offer a draw. Not required by the subject.

## Fixed

- The console showed "Failed to load resource: 401" on the Privacy and Terms pages.
- The game clock didn't work; it was removed.
- Promotion is always queen; now properly select the piece you need - online match only - local and login are gimmick "no rules" and no backend validation (funny)
