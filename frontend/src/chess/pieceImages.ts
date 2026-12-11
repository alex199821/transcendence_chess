import type { PieceColor, PieceType } from './fen'

// Every piece image in src/assets/pieces/<folder>/<file>.png, by file path.
// Vite gives each file its final URL when it builds the app (with a hash in the name,
// so browsers download it again when the picture changes).
const images = import.meta.glob<string>('../assets/pieces/*/*.png', { eager: true, import: 'default' })

// The URL of a normal piece image, e.g. pieceImage('white', 'king').
export function pieceImage(color: PieceColor, type: PieceType): string {
  return images[`../assets/pieces/${color}/${color}_${type}.png`]
}
