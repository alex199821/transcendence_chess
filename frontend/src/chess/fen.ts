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

const PIECE_LETTERS: Record<PieceType, string> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
}

// "e2" → [6, 4]: row 6 (rank 2, counted from the top), column 4 (file e).
function toRowCol(square: string): [number, number] {
  const col = 'abcdefgh'.indexOf(square[0])
  const row = 8 - Number(square[1])
  return [row, col]
}

// The opposite of parseFen: 8 rows of squares → "rnbqkbnr/pppppppp/8/..."
function toPlacement(position: (Piece | null)[][]): string {
  const rows = position.map((row) => {
    let text = ''
    let empty = 0 // how many empty squares in a row we have counted
    for (const piece of row) {
      if (piece === null) {
        empty++
        continue
      }
      if (empty > 0) {
        text += empty
        empty = 0
      }
      const letter = PIECE_LETTERS[piece.type]
      text += piece.color === 'white' ? letter.toUpperCase() : letter
    }
    if (empty > 0) text += empty
    return text
  })
  return rows.join('/')
}

const PROMO_TYPES: Record<string, PieceType> = {
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
}

// TEMPORARY, for testing without the server: moves a piece and returns the new FEN.
// No chess rules! Later the server does the move and sends us the new FEN.
export function movePiece(fen: string, uci: string): string {
  const position = parseFen(fen)
  const [fromRow, fromCol] = toRowCol(uci.slice(0, 2))
  const [toRow, toCol] = toRowCol(uci.slice(2, 4))

  let piece = position[fromRow][fromCol]
  if (piece !== null && uci.length === 5) {
    piece = { color: piece.color, type: PROMO_TYPES[uci[4]] ?? 'queen' }
  }
  position[toRow][toCol] = piece // whatever stood there is replaced (= captured)
  position[fromRow][fromCol] = null

  const rest = fen.split(' ').slice(1).join(' ') // " w KQkq - 0 1" stays as it was
  return `${toPlacement(position)} ${rest}`
}