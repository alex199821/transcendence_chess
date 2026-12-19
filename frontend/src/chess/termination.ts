// The ways a game can end that have their own text (game.termination.* in common.json).
// Anything else shows "Game over". Used by the Game page and the Watch page.
const TERMINATIONS = [
  'checkmate',
  'stalemate',
  'insufficient_material',
  'seventyfive_moves',
  'fivefold_repetition',
  'fifty_moves',
  'threefold_repetition',
  'resignation',
  'abandoned',
] as const
type Termination = (typeof TERMINATIONS)[number]

// The translation key for how the game ended, e.g. "game.termination.checkmate".
export function terminationKey(value: string): `game.termination.${Termination | 'other'}` {
  const known = (TERMINATIONS as readonly string[]).includes(value)
  return `game.termination.${known ? (value as Termination) : 'other'}`
}
