import type { PieceColor, PieceType } from './fen'
import { currentPieceSet, type PieceSet } from './pieceSet'

// Every piece image in src/assets/pieces/<folder>/<file>.png, by file path.
// Vite gives each file its final URL when it builds the app (with a hash in the name,
// so browsers download it again when the picture changes).
const images = import.meta.glob<string>('../assets/pieces/*/*.png', { eager: true, import: 'default' })
const paths = Object.keys(images)

// The URL of a piece image in the chosen set, e.g. pieceImage('white', 'king').
//   classic:    pieces/white/white_king.png,              pieces/black/black_king.png
//   heavenHell: pieces/white_heaven/white_king_heaven.png, pieces/black_hell/black_king_hell.png
// Components that use it should also call usePieceSet(), so they change with the set.
export function pieceImage(color: PieceColor, type: PieceType, set: PieceSet = currentPieceSet()): string {
  const classic = images[`../assets/pieces/${color}/${color}_${type}.png`]
  if (set === 'classic') return classic

  const folder = color === 'white' ? 'white_heaven' : 'black_hell'
  const ending = `${type}_${color === 'white' ? 'heaven' : 'hell'}.png`
  // Found by its ending, not its exact name: one file is spelled "black__knight_hell.png".
  const path = paths.find((p) => p.startsWith(`../assets/pieces/${folder}/`) && p.endsWith(`_${ending}`))
  return path ? images[path] : classic // no special picture: use the normal one
}
