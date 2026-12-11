import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import Square from './Square'
import { parseFen, type Piece, type PieceColor } from '../chess/fen'
import { legalTargets } from '../chess/legalMoves'
import { pieceImage } from '../chess/pieceImages'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1]

// The mouse/finger must move this many pixels before a press becomes a drag (otherwise it's a click).
const DRAG_THRESHOLD = 4

type BoardProps = {
  fen: string
  myColor: PieceColor | 'both' // which pieces I may move ('both' = free play, e.g. on the Login page)
  onMove: (uci: string) => void // called with e.g. "e2e4"
  orientation?: PieceColor // which side is at the bottom (default: white)
  disabled?: boolean // nothing can be moved, e.g. while it's the opponent's turn
}

type Selected = { name: string; piece: Piece } | null

// A piece being dragged: where it came from, where the pointer is now, and how big to draw it.
type Drag = {
  name: string
  piece: Piece
  startX: number
  startY: number
  x: number
  y: number
  size: number // the square's width, so the floating piece has the same size
  moved: boolean // false until the pointer moved more than DRAG_THRESHOLD
}

// The name of the square at this point on the screen (e.g. "e4"), or null if it's not a square.
function squareAt(x: number, y: number): string | null {
  return document.elementFromPoint(x, y)?.closest('[data-square]')?.getAttribute('data-square') ?? null
}

// Two ways to move, both end in movePieceTo():
//   click:         click a piece, then click the target square
//   drag and drop: press on a piece, drag it, release it on the target square
export default function Board({ fen, myColor, onMove, orientation = 'white', disabled = false }: BoardProps) {
  const position = parseFen(fen)
  const [selected, setSelected] = useState<Selected>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [overSquare, setOverSquare] = useState<string | null>(null) // square under the dragged piece
  const justDragged = useRef(false) // ignore the click the browser sends right after a drag
  // Was the pressed piece already picked up before this press? Then a plain click puts it down.
  // null = no press happened (e.g. a click from the keyboard).
  const wasSelectedBeforePress = useRef<boolean | null>(null)

  // The piece on a square, e.g. pieceOn("e2").
  function pieceOn(name: string): Piece | null {
    return position[8 - Number(name[1])][FILES.indexOf(name[0])]
  }

  // Is this piece one of the colors I play? (Ignores what is picked up right now.)
  function isMyColor(piece: Piece | null): piece is Piece {
    if (disabled) return false
    return piece !== null && (myColor === 'both' || piece.color === myColor)
  }

  // May I pick up this piece? With 'both': any color, but once a piece is picked up only
  // that same color (so clicking the other color captures instead of switching).
  function isMine(piece: Piece | null): piece is Piece {
    if (!isMyColor(piece)) return false
    if (myColor === 'both') return selected === null || piece.color === selected.piece.color
    return true
  }

  // Move the picked-up piece to this square (called by click and by drop).
  function movePieceTo(from: NonNullable<Selected>, to: string) {
    const isPromotion = from.piece.type === 'pawn' && (to[1] === '8' || to[1] === '1')
    onMove(from.name + to + (isPromotion ? 'q' : ''))
    setSelected(null)
  }

  function handleClick(name: string, piece: Piece | null) {
    if (justDragged.current) return // this "click" was the end of a drag
    if (disabled) return

    // 1. Clicked one of my pieces: pick it up (or put it down if it was already picked up).
    //    The press already picked it up, so look at how it was BEFORE the press.
    const wasSelected = wasSelectedBeforePress.current ?? selected?.name === name
    wasSelectedBeforePress.current = null
    if (isMine(piece)) {
      setSelected(wasSelected ? null : { name, piece })
      return
    }

    // 2. Nothing picked up, and this is not my piece: do nothing.
    if (selected === null) return

    // 3. A piece is picked up, and this square is empty or has an opponent's piece: move.
    movePieceTo(selected, name)
  }

  // Pressed on one of my pieces: pick it up right away (yellow) and get ready to drag it.
  function handlePointerDown(event: ReactPointerEvent, name: string, piece: Piece) {
    if (event.button !== 0) return // left mouse button (or a finger) only
    wasSelectedBeforePress.current = selected?.name === name
    setSelected({ name, piece })
    const size = event.currentTarget.getBoundingClientRect().width
    const { clientX: x, clientY: y } = event
    setDrag({ name, piece, startX: x, startY: y, x, y, size, moved: false })
  }

  // While a piece is pressed: follow the pointer, and drop it when the button/finger is released.
  useEffect(() => {
    if (drag === null) return

    function handleMove(event: PointerEvent) {
      setDrag((d) => {
        if (d === null) return null
        const distance = Math.hypot(event.clientX - d.startX, event.clientY - d.startY)
        return { ...d, x: event.clientX, y: event.clientY, moved: d.moved || distance > DRAG_THRESHOLD }
      })
      setOverSquare(squareAt(event.clientX, event.clientY))
    }

    function handleUp(event: PointerEvent) {
      setDrag(null)
      setOverSquare(null)
      if (drag === null || !drag.moved) return // just a click: handleClick does the work

      justDragged.current = true
      setTimeout(() => (justDragged.current = false)) // after the browser's click event

      const from = { name: drag.name, piece: drag.piece }
      const to = squareAt(event.clientX, event.clientY)
      const target = to === null ? null : pieceOn(to)
      // Dropped off the board, back on its own square or on my own piece: keep it picked up.
      if (to === null || to === from.name || (target !== null && target.color === from.piece.color)) {
        setSelected(from)
        return
      }
      movePieceTo(from, to)
    }

    function handleCancel() {
      setDrag(null)
      setOverSquare(null)
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
    }
  })

  const isDragging = drag !== null && drag.moved

  // Where the picked-up piece may legally go (golden dots). Only recalculated when the
  // position or the picked-up piece changes, not on every mouse move.
  const selectedName = selected?.name ?? null
  const selectedColor = selected?.piece.color ?? null
  const targets = useMemo(
    () => new Set(selectedName && selectedColor ? legalTargets(fen, selectedName, selectedColor) : []),
    [fen, selectedName, selectedColor],
  )

  const squares = []

  // Black at the bottom = the board turned around: rank 1 on top, file h on the left.
  // So we walk the same rows and columns, just backwards (row 0 shows row 7, and so on).
  const flipped = orientation === 'black'

  for (let screenRow = 0; screenRow < 8; screenRow++) {
    for (let screenCol = 0; screenCol < 8; screenCol++) {
      const row = flipped ? 7 - screenRow : screenRow
      const col = flipped ? 7 - screenCol : screenCol
      const name = `${FILES[col]}${RANKS[row]}`
      const isLight = (row + col) % 2 === 0
      const piece = position[row][col]

      squares.push(
        <Square
          key={name}
          name={name}
          isLight={isLight}
          piece={piece}
          isSelected={selected?.name === name}
          isClickable={isMine(piece) || selected !== null}
          isDraggable={isMine(piece)}
          isDragging={isDragging && drag.name === name}
          isDragOver={isDragging && overSquare === name}
          isLegalTarget={targets.has(name)}
          onClick={() => handleClick(name, piece)}
          onPointerDown={(event) => piece && handlePointerDown(event, name, piece)}
        />,
      )
    }
  }

  return (
    <div className="grid grid-cols-8 w-full max-w-[560px] select-none">
      {squares}

      {/* The real piece, following the pointer while dragging. pointer-events-none: it must
          not be "the thing under the pointer", so squareAt() finds the square below it.
          createPortal puts it straight into <body>, so no parent box can shift or clip it. */}
      {isDragging &&
        createPortal(
        <img
          src={pieceImage(drag.piece.color, drag.piece.type)}
          alt=""
          className="pointer-events-none fixed z-50 [image-rendering:pixelated]"
          style={{
            width: drag.size,
            height: drag.size,
            left: drag.x - drag.size / 2,
            top: drag.y - drag.size / 2,
          }}
        />,
          document.body,
        )}
    </div>
  )
}
