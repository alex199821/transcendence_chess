import { useState } from 'react'
import Square from './Square'
import { parseFen, type Piece, type PieceColor } from '../chess/fen'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1]

type BoardProps = {
  fen: string
  myColor: PieceColor // which pieces I may move
  onMove: (uci: string) => void // called with e.g. "e2e4"
}

type Selected = { name: string; piece: Piece } | null

export default function Board({ fen, myColor, onMove }: BoardProps) {
  const position = parseFen(fen)
  const [selected, setSelected] = useState<Selected>(null)

  function handleClick(name: string, piece: Piece | null) {
    const isMine = piece !== null && piece.color === myColor

    // 1. Clicked one of my pieces: pick it up (or put it down if it was already picked up).
    if (isMine) {
      setSelected(selected?.name === name ? null : { name, piece })
      return
    }

    // 2. Nothing picked up, and this is not my piece: do nothing.
    if (selected === null) return

    // 3. A piece is picked up, and this square is empty or has an opponent's piece: move.
    const isPromotion = selected.piece.type === 'pawn' && (name[1] === '8' || name[1] === '1')
    onMove(selected.name + name + (isPromotion ? 'q' : ''))
    setSelected(null)
  }

  const squares = []

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const name = `${FILES[col]}${RANKS[row]}`
      const isLight = (row + col) % 2 === 0
      const piece = position[row][col]
      const isMine = piece !== null && piece.color === myColor

      squares.push(
        <Square
          key={name}
          name={name}
          isLight={isLight}
          piece={piece}
          isSelected={selected?.name === name}
          isClickable={isMine || selected !== null}
          onClick={() => handleClick(name, piece)}
        />,
      )
    }
  }

  return <div className="grid grid-cols-8 w-full max-w-[560px]">{squares}</div>
}
