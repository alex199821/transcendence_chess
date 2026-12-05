export type PieceColor = 'white' | 'black'
export type PieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king'
export type Piece = { color: PieceColor; type: PieceType }

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const PIECE_TYPES: Record<string, PieceType> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

// Turns a FEN into 8 rows of 8 squares. Row 0 = rank 8 (top), col 0 = file a (left).
// Each square holds a Piece, or null if it is empty.
export function parseFen(fen: string): (Piece | null)[][] {
  const placement = fen.split(' ')[0]
  const rows = placement.split('/')

  return rows.map((row) => {
    const squares: (Piece | null)[] = []

    for (const char of row) {
      if (char >= '1' && char <= '8') {
        // a digit: that many empty squares
        for (let i = 0; i < Number(char); i++) {
          squares.push(null)
        }
      } else {
        // a letter: a piece
        const color: PieceColor = char === char.toUpperCase() ? 'white' : 'black'
        const type = PIECE_TYPES[char.toLowerCase()]
        squares.push({ color, type })
      }
    }

    return squares
  })
}
