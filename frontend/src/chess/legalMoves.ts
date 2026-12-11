import { Chess, type Square } from 'chess.js'
import type { PieceColor } from './fen'

// The squares the piece on `square` may legally move to right now, using the real chess rules
// (chess.js): e.g. legalTargets(START_FEN, 'g1', 'white') -> ['f3', 'h3'].
//
// We ask "as if it were this color's turn", so it also works on boards where nobody keeps
// track of whose turn it is (the Login page, the local game). If the position is impossible
// (e.g. a king was captured on the free-play board), there are no dots: [].
export function legalTargets(fen: string, square: string, color: PieceColor): string[] {
  const parts = fen.split(' ')
  const turn = color === 'white' ? 'w' : 'b'
  if (parts[1] !== turn) {
    parts[1] = turn
    parts[3] = '-' // an en passant square only makes sense for the real side to move
  }
  try {
    const game = new Chess(parts.join(' '))
    return game.moves({ square: square as Square, verbose: true }).map((move) => move.to)
  } catch {
    return []
  }
}
