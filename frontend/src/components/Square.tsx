import type { Piece } from '../chess/fen'

type SquareProps = {
  isLight: boolean
  name: string // e.g. "e4"
  piece: Piece | null
}

export default function Square({ isLight, name, piece }: SquareProps) {
  return (
    <div
      title={name}
      className={`aspect-square ${isLight ? 'bg-amber-100' : 'bg-amber-800'}`}
    >
      {piece && (
        <img
          src={`/pieces/${piece.color}/${piece.color}_${piece.type}.png`}
          alt={`${piece.color} ${piece.type}`}
          className="w-full h-full [image-rendering:pixelated]"
          draggable={false}
        />
      )}
    </div>
  )
}
