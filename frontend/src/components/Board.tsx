import Square from './Square'
import { parseFen } from '../chess/fen'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1]

type BoardProps = {
  fen: string
}

export default function Board({ fen }: BoardProps) {
  const position = parseFen(fen)
  const squares = []

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const name = `${FILES[col]}${RANKS[row]}`
      const isLight = (row + col) % 2 === 0
      const piece = position[row][col]
      squares.push(<Square key={name} name={name} isLight={isLight} piece={piece} />)
    }
  }

  return <div className="grid grid-cols-8 w-full max-w-[560px]">{squares}</div>
}
