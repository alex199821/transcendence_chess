import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import type { FriendsOverview, UserPublic } from '../api/types'
import Board from '../components/Board'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'
import { PlayerBar } from '../components/PlayerBar'
import { Stopwatch } from '../components/Stopwatch'
import { START_FEN, movePiece, type PieceColor } from '../chess/fen'

// How long the flip takes: half to turn the board on its edge, half to turn it back flat.
const FLIP_HALF_MS = 300
// A short pause after a move before the board flips, so you see where the piece went.
const PAUSE_BEFORE_FLIP_MS = 250

// The 3D turn of the board. perspective = how far away the "camera" is (smaller = stronger 3D).
const tilt = (degrees: number) => ({ transform: `perspective(1000px) rotateX(${degrees}deg)` })

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// The offline game: two people take turns at one board. After every move the board flips
// over (along the x axis), so the player whose turn it is always has their pieces at the bottom.
export function GamePageLocal() {
  const { t } = useTranslation()
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  const [fen, setFen] = useState(START_FEN)
  const [startedAt, setStartedAt] = useState<number | null>(null) // time of the first move, null = no move yet
  const [turn, setTurn] = useState<PieceColor>('white') // whose move it is = whose side is at the bottom
  const [flipping, setFlipping] = useState(false) // true during the flip: no clicking then
  const boardRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  // Load who is logged in, once, when the page opens (for the avatar in the header).
  useEffect(() => {
    async function loadMe() {
      try {
        const response = await fetch('/api/auth/me')
        if (response.status === 401) {
          navigate('/') // not logged in: back to the Login page
          return
        }
        if (response.ok) setMe(await response.json())
        const friendsResponse = await fetch('/api/friends')
        if (friendsResponse.ok) {
          const overview: FriendsOverview = await friendsResponse.json()
          setFriends(overview.friends)
        }
      } catch {
        // Server not reachable: the header just shows no avatar.
      }
    }
    loadMe()
  }, [navigate])

  const onlineFriends = friends.filter((friend) => friend.online)

  async function handleMove(uci: string) {
    setFen(movePiece(fen, uci))
    if (startedAt === null) setStartedAt(Date.now()) // the first move starts the stopwatch

    const next = turn === 'white' ? 'black' : 'white'
    setFlipping(true)
    await wait(PAUSE_BEFORE_FLIP_MS)
    await flipBoard(() => setTurn(next))
    setFlipping(false)
  }

  // Turns the board on its edge, runs `swap` while nobody can see the board's face,
  // then turns it back flat: it looks like the board flipped over.
  async function flipBoard(swap: () => void) {
    const board = boardRef.current
    // People who turned off animations in their system settings get the switch without it.
    if (board === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      swap()
      return
    }
    // fill: 'forwards' = stay on the edge after the first half, until the second half starts.
    await board.animate([tilt(0), tilt(90)], { duration: FLIP_HALF_MS, easing: 'ease-in', fill: 'forwards' }).finished
    swap() // now black/white is at the bottom and the names change places
    await board.animate([tilt(-90), tilt(0)], { duration: FLIP_HALF_MS, easing: 'ease-out', fill: 'forwards' }).finished
    board.getAnimations().forEach((animation) => animation.cancel()) // back to normal, no leftover transform
  }

  // The two players: me as white, the other person at this device as black.
  const whitePlayer = <PlayerBar name={me?.display_name ?? ''} elo={me?.elo} avatar={me?.avatar_url} side="white" />
  const blackPlayer = <PlayerBar name={t('game.opponent')} side="black" />
  // The player whose turn it is sits at the bottom, next to their own pieces.
  const topPlayer = turn === 'white' ? blackPlayer : whitePlayer
  const bottomPlayer = turn === 'white' ? whitePlayer : blackPlayer

  return (
    // Phone and tablet: the page scrolls normally, everything in one column.
    // PC (lg and wider): the page is exactly one screen high (h-dvh), so nothing scrolls.
    <div className="flex min-h-screen flex-col lg:h-dvh lg:min-h-0">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      {/* [container-type:size] lets the grid below measure this box: 100cqh = its height. */}
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:flex lg:min-h-0 lg:items-center lg:p-8 lg:[container-type:size]">
        {/*
          The layout, by area name:
            Phone:  opponent / board / you / info / friends / fold   (one column, top to bottom)
            PC:     left | board | right   (one row)
          On PC the grid is exactly as tall as the board: min(560px, the height of <main>).
          The middle column is just as wide, so the board is a square, and the two side columns
          share the rest equally, so the board stays exactly in the middle.
        */}
        <div
          className="grid w-full gap-6 [grid-template-areas:'opponent''board''you''info''friends''fold']
            lg:h-[min(560px,100cqh)] lg:grid-cols-[minmax(0,1fr)_min(560px,100cqh)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]
            lg:[grid-template-areas:'left_board_right']"
        >
          {/* LEFT column. `contents` on phones: its children become rows of the grid above
              (so the opponent can be above the board). On PC it's one column: opponent on top,
              me at the bottom (lined up with the board's top and bottom edge), info box between. */}
          <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-6 lg:[grid-area:left]">
            {/* The player windows only take the space they need. lg:ml-auto pushes them to the
                right, next to the board. */}
            <div className="w-fit [grid-area:opponent] lg:ml-auto">
              {topPlayer}
            </div>

            {/* relative: the stopwatch inside is placed relative to this window. */}
            <section className="relative h-40 border-3 border-black bg-white p-4 text-sm [grid-area:info] lg:h-auto lg:min-h-0 lg:flex-1">
              {t('game.infoWindow')}
              {/* Stopwatch, exactly in the vertical middle of the window, on the right side:
                  top-1/2 puts its top edge at the middle, -translate-y-1/2 moves it up by half its own height. */}
              <div className="absolute top-1/2 right-4 -translate-y-1/2">
                <Stopwatch startedAt={startedAt} />
              </div>
            </section>

            <div className="w-fit [grid-area:you] lg:ml-auto">
              {bottomPlayer}
            </div>
          </div>

          {/* MIDDLE: the board, as big as its square area (at most 560px).
              Only the player whose turn it is can move, and nobody while it flips. */}
          <div
            ref={boardRef}
            className={`mx-auto w-full max-w-[560px] [grid-area:board] lg:size-full ${flipping ? 'pointer-events-none' : ''}`}
          >
            <Board fen={fen} myColor={turn} orientation={turn} onMove={handleMove} />
          </div>

          {/* RIGHT column: friends on top, the foldable window fills the rest down to the board's bottom edge. */}
          <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-6 lg:[grid-area:right]">
            {/* A long friends list scrolls inside its box instead of the page. */}
            <div className="[grid-area:friends] lg:max-h-1/2 lg:shrink-0 lg:overflow-y-auto">
              <Panel title={t('friends.online')}>
                {onlineFriends.length === 0 && <p>{t('friends.noneOnline')}</p>}
                {/* TODO (later): pass onAction to show the Challenge button, once the backend can send challenges. */}
                {onlineFriends.map((friend) => (
                  <ListRow key={friend.id} type="friend" data={friend} />
                ))}
              </Panel>
            </div>

            {/* <details> is the browser's own fold-out box: click the title to open or close it. */}
            <details
              open
              className="group flex flex-col border-3 border-black bg-white [grid-area:fold] lg:min-h-0 lg:open:flex-1"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 bg-black px-4 py-2 font-pixel text-xl/7 font-semibold text-white [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="inline-block transition-transform group-open:rotate-90">
                  ▶
                </span>
                {t('game.foldableWindow')}
              </summary>
              <div className="h-40 p-4 lg:h-auto">{/* content comes later */}</div>
            </details>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
