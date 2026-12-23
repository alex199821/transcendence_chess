import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import Square from './Square'
import { parseFen, type Piece, type PieceColor, type PieceType } from '../chess/fen'
import { legalTargets } from '../chess/legalMoves'
import { pieceImage } from '../chess/pieceImages'
import { usePieceSet, type PieceSet } from '../chess/pieceSet'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1]

const DRAG_THRESHOLD = 4

const PROMO_CHOICES: { type: PieceType; letter: string }[] = [
  { type: 'queen', letter: 'q' },
  { type: 'rook', letter: 'r' },
  { type: 'bishop', letter: 'b' },
  { type: 'knight', letter: 'n' },
]

type BoardProps = {
  fen: string
  myColor: PieceColor | 'both'
  onMove: (uci: string) => void
  orientation?: PieceColor
  disabled?: boolean
  ruleless?: boolean
  // Which piece set each color is drawn in. Online: my set for my pieces, the opponent's for theirs.
  // Left out (local game, login page): both colors use the set chosen with the pawn button.
  pieceSets?: Partial<Record<PieceColor, PieceSet>>
}

type Selected = { name: string; piece: Piece } | null

type Drag = {
  name: string
  piece: Piece
  startX: number
  startY: number
  x: number
  y: number
  size: number
  moved: boolean
}

function squareAt(x: number, y: number): string | null {
  return document.elementFromPoint(x, y)?.closest('[data-square]')?.getAttribute('data-square') ?? null
}

export default function Board({ fen, myColor, onMove, orientation = 'white', disabled = false, ruleless = false, pieceSets }: BoardProps) {
  usePieceSet() // draw again when the piece set changes (pawn button in the header)
  const position = parseFen(fen)
  const [selected, setSelected] = useState<Selected>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [overSquare, setOverSquare] = useState<string | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: NonNullable<Selected>; to: string } | null>(null)
  const justDragged = useRef(false)
  const wasSelectedBeforePress = useRef<boolean | null>(null)

  useEffect(() => {
    setPendingPromo(null)
  }, [fen])

  useEffect(() => {
    if (pendingPromo === null) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setPendingPromo(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendingPromo])

  function pieceOn(name: string): Piece | null {
    return position[8 - Number(name[1])][FILES.indexOf(name[0])]
  }

  function isMyColor(piece: Piece | null): piece is Piece {
    if (disabled) return false
    return piece !== null && (myColor === 'both' || piece.color === myColor)
  }

  function isMine(piece: Piece | null): piece is Piece {
    if (!isMyColor(piece)) return false
    if (myColor === 'both') return selected === null || piece.color === selected.piece.color
    return true
  }

  function movePieceTo(from: NonNullable<Selected>, to: string) {
    const isPromotion =
      from.piece.type === 'pawn' && (to[1] === '8' || to[1] === '1') && (ruleless || targets.has(to))
    if (isPromotion) {
      setPendingPromo({ from, to })
      return
    }
    onMove(from.name + to)
    setSelected(null)
  }

  function choosePromotion(letter: string) {
    if (pendingPromo === null) return
    onMove(pendingPromo.from.name + pendingPromo.to + letter)
    setPendingPromo(null)
    setSelected(null)
  }

  function handleClick(name: string, piece: Piece | null) {
    if (justDragged.current) return
    if (disabled) return

    const wasSelected = wasSelectedBeforePress.current ?? selected?.name === name
    wasSelectedBeforePress.current = null
    if (isMine(piece)) {
      setSelected(wasSelected ? null : { name, piece })
      return
    }

    if (selected === null) return

    movePieceTo(selected, name)
  }

  function handlePointerDown(event: ReactPointerEvent, name: string, piece: Piece) {
    if (event.button !== 0) return
    wasSelectedBeforePress.current = selected?.name === name
    setSelected({ name, piece })
    const size = event.currentTarget.getBoundingClientRect().width
    const { clientX: x, clientY: y } = event
    setDrag({ name, piece, startX: x, startY: y, x, y, size, moved: false })
  }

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
      if (drag === null || !drag.moved) return

      justDragged.current = true
      setTimeout(() => (justDragged.current = false))

      const from = { name: drag.name, piece: drag.piece }
      const to = squareAt(event.clientX, event.clientY)
      const target = to === null ? null : pieceOn(to)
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

  const selectedName = selected?.name ?? null
  const selectedColor = selected?.piece.color ?? null
  const targets = useMemo(
    () => new Set(selectedName && selectedColor ? legalTargets(fen, selectedName, selectedColor) : []),
    [fen, selectedName, selectedColor],
  )

  const squares = []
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
          pieceSet={piece ? pieceSets?.[piece.color] : undefined}
          onClick={() => handleClick(name, piece)}
          onPointerDown={(event) => piece && handlePointerDown(event, name, piece)}
        />,
      )
    }
  }

  return (
    <div className="relative grid grid-cols-8 w-full max-w-[560px] select-none">
      {squares}

      {isDragging &&
        createPortal(
        <img
          src={pieceImage(drag.piece.color, drag.piece.type, pieceSets?.[drag.piece.color])}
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

      {pendingPromo && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/40"
          onClick={() => setPendingPromo(null)}
        >
          <div
            className="flex gap-2 border-3 border-black bg-white p-2"
            onClick={(event) => event.stopPropagation()}
          >
            {PROMO_CHOICES.map(({ type, letter }) => (
              <button
                key={letter}
                type="button"
                onClick={() => choosePromotion(letter)}
                className="size-16 border-2 border-black bg-amber-100 hover:bg-yellow-300"
              >
                <img
                  src={pieceImage(pendingPromo.from.piece.color, type, pieceSets?.[pendingPromo.from.piece.color])}
                  alt={type}
                  className="h-full w-full [image-rendering:pixelated]"
                  draggable={false}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}