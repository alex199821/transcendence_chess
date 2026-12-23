import type { PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Piece } from '../chess/fen'
import { pieceImage } from '../chess/pieceImages'
import { usePieceSet, type PieceSet } from '../chess/pieceSet'

type SquareProps = {
  isLight: boolean
  name: string // e.g. "e4"
  piece: Piece | null
  isSelected: boolean // this square's piece is picked up
  isClickable: boolean // clicking here does something
  isDraggable: boolean // this square's piece may be dragged
  isDragging: boolean // this square's piece is being dragged right now (show it faded here)
  isDragOver: boolean // a dragged piece is above this square
  isLegalTarget: boolean // the picked-up piece may legally move here (golden dot)
  pieceSet?: PieceSet // draw the piece in this set (left out: the set chosen with the pawn button)
  onClick: () => void
  onPointerDown: (event: PointerEvent) => void // pressed on the piece (start of a drag)
}

export default function Square(props: SquareProps) {
  usePieceSet() // draw again when the piece set changes (pawn button in the header)
  const { isLight, name, piece, isSelected, isClickable, isDraggable, isDragging, isDragOver, isLegalTarget } = props
  const { t } = useTranslation()

  let color = isLight ? 'bg-amber-100' : 'bg-amber-800'
  if (isSelected) color = 'bg-yellow-300'

  // Hover highlight: a frame on the inside edge of the square the mouse is over.
  // ring-4 = 4px thick, ring-inset = drawn inside the square, /50 = 50% see-through.
  // While dragging, isDragOver shows the same frame (fingers on a touch screen have no hover).
  let hover = isLight
    ? 'hover:ring-4 hover:ring-inset hover:ring-amber-800/40'
    : 'hover:ring-4 hover:ring-inset hover:ring-amber-100/50'
  if (isDragOver) hover = isLight ? 'ring-4 ring-inset ring-amber-800/40' : 'ring-4 ring-inset ring-amber-100/50'

  return (
    <button
      type="button"
      title={name}
      data-square={name} // lets the Board find which square is under the pointer
      onClick={props.onClick}
      // relative: the golden dot below is placed over this square.
      className={`relative aspect-square w-full ${color} ${hover} ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {piece && (
        <img
          src={pieceImage(piece.color, piece.type, props.pieceSet)}
          alt={t(`pieces.${piece.color}.${piece.type}`)}
          // touch-none: on phones, dragging the piece must not scroll the page
          className={`w-full h-full [image-rendering:pixelated] ${isDraggable ? 'cursor-grab touch-none' : ''} ${isDragging ? 'opacity-30' : ''}`}
          draggable={false} // no browser drag picture: the Board draws the real piece instead
          onPointerDown={isDraggable ? props.onPointerDown : undefined}
        />
      )}
      {/* Golden dot: the picked-up piece may legally move here. 1/4.5 of the square wide
          (100% / 4.5 = 22.222%), exactly in the middle, on top of the piece (visible on captures too). */}
      {isLegalTarget && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[22.222%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e8b100] shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
        />
      )}
    </button>
  )
}
