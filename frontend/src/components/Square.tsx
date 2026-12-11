import { useTranslation } from 'react-i18next'
import type { Piece } from '../chess/fen'
import { pieceImage } from '../chess/pieceImages'

type SquareProps = {
  isLight: boolean
  name: string // e.g. "e4"
  piece: Piece | null
  isSelected: boolean // this square's piece is picked up
  isClickable: boolean // clicking here does something
  onClick: () => void
}

export default function Square({ isLight, name, piece, isSelected, isClickable, onClick }: SquareProps) {
  const { t } = useTranslation()
  let color = isLight ? 'bg-amber-100' : 'bg-amber-800'
  if (isSelected) color = 'bg-yellow-300'

  return (
    <button
      type="button"
      title={name}
      onClick={onClick}
      className={`aspect-square w-full ${color} ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {piece && (
        <img
          src={pieceImage(piece.color, piece.type)}
          alt={t(`pieces.${piece.color}.${piece.type}`)}
          className="w-full h-full [image-rendering:pixelated]"
          draggable={false}
        />
      )}
    </button>
  )
}
