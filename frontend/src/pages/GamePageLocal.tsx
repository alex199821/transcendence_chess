import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { usePlayerStatus, withStatus } from '../api/playerStatus'
import { connectSocket } from '../api/socket'
import type { ChessMoveResult, FriendsOverview, UserMe, UserPublic } from '../api/types'
import { Alert } from '../components/Alert'
import Board from '../components/Board'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'
import { PlayerBar } from '../components/PlayerBar'
import { START_FEN, type PieceColor } from '../chess/fen'
import { legalTargets } from '../chess/legalMoves'
import { useLockPieceSet } from '../chess/pieceSet'
import { terminationKey } from '../chess/termination'

const FLIP_HALF_MS = 300
const PAUSE_BEFORE_FLIP_MS = 250

const tilt = (degrees: number) => ({ transform: `perspective(1000px) rotateX(${degrees}deg)` })

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function GamePageLocal() {
  const { t } = useTranslation()
  const [me, setMe] = useState<UserPublic | null>(null)
  const [friends, setFriends] = useState<UserPublic[]>([])
  const [fen, setFen] = useState(START_FEN)
  const [turn, setTurn] = useState<PieceColor>('white')
  const [check, setCheck] = useState(false)
  const [over, setOver] = useState<{ result: string; termination: string } | null>(null)
  // The match runs from opening this page until it ends: the piece set can't be switched meanwhile
  // (pawn button in the header). Choose the set before starting a local game.
  useLockPieceSet(over === null)
  const [flipping, setFlipping] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  usePlayerStatus((status) => setFriends((list) => withStatus(list, status)))

  useEffect(() => {
    async function loadMe() {
      try {
        const response = await fetch('/api/auth/me')
        const user: UserMe | null | undefined = response.ok ? await response.json() : undefined
        if (user === null) {
          navigate('/')
          return
        }
        connectSocket() // logged in: now the game server accepts our live connection
        if (user !== undefined) setMe(user)
        const friendsResponse = await fetch('/api/friends')
        if (friendsResponse.ok) {
          const overview: FriendsOverview = await friendsResponse.json()
          setFriends(overview.friends)
        }
      } catch {
      }
    }
    loadMe()
  }, [navigate])

  const onlineFriends = friends.filter((friend) => friend.online)

  async function handleMove(uci: string) {
    // Check the move here first: the server answers an illegal one with 422,
    // and Chrome prints every such answer as an error in the console.
    if (!legalTargets(fen, uci.slice(0, 2), turn).includes(uci.slice(2, 4))) {
      setNotice(t('game.rejected.illegal_move'))
      return
    }
    setFlipping(true)
    setNotice(null)
    try {
      const response = await fetch('/api/chess/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, uci }),
      })
      if (response.status === 422) {
        setNotice(t('game.rejected.illegal_move'))
        return
      }
      if (!response.ok) {
        setNotice(t('errors.network'))
        return
      }
      const data: ChessMoveResult = await response.json()
      setFen(data.fen)
      setCheck(data.check)
      if (data.result !== null && data.termination !== null) {
        setTurn(data.turn)
        setOver({ result: data.result, termination: data.termination })
        return
      }
      await wait(PAUSE_BEFORE_FLIP_MS)
      await flipBoard(() => setTurn(data.turn))
    } catch {
      setNotice(t('errors.network'))
    } finally {
      setFlipping(false)
    }
  }

  async function flipBoard(swap: () => void) {
    const board = boardRef.current
    if (board === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      swap()
      return
    }
    await board.animate([tilt(0), tilt(90)], { duration: FLIP_HALF_MS, easing: 'ease-in', fill: 'forwards' }).finished
    swap()
    await board.animate([tilt(-90), tilt(0)], { duration: FLIP_HALF_MS, easing: 'ease-out', fill: 'forwards' }).finished
    board.getAnimations().forEach((animation) => animation.cancel())
  }

  const whitePlayer = <PlayerBar name={me?.display_name ?? ''} elo={me?.elo} avatar={me?.avatar_url} side="white" />
  const blackPlayer = <PlayerBar name={t('game.opponent')} side="black" />
  const topPlayer = turn === 'white' ? blackPlayer : whitePlayer
  const bottomPlayer = turn === 'white' ? whitePlayer : blackPlayer

  return (
    <div className="flex min-h-screen flex-col lg:h-dvh lg:min-h-0">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      {notice && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2">
          <Alert type="warning" message={notice} />
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:flex lg:min-h-0 lg:items-center lg:p-8 lg:[container-type:size]">
        <div
          className="grid w-full grid-cols-[minmax(0,1fr)] gap-6 [grid-template-areas:'opponent''board''you''friends']
            lg:h-[min(560px,100cqh)] lg:grid-cols-[minmax(0,1fr)_min(560px,100cqh)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]
            lg:[grid-template-areas:'left_board_right']"
        >
          <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:justify-between lg:gap-6 lg:[grid-area:left]">
            <div className="w-fit max-w-full [grid-area:opponent] lg:ml-auto">
              {topPlayer}
            </div>

            <div className="w-fit max-w-full [grid-area:you] lg:ml-auto">
              {bottomPlayer}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[560px] [grid-area:board] lg:size-full">
            <div ref={boardRef} className={flipping ? 'pointer-events-none' : ''}>
              <Board fen={fen} myColor={turn} orientation={turn} disabled={over !== null} onMove={handleMove} />
            </div>
            {over && (
              <p
                aria-live="polite"
                className="pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded bg-black/80 px-3 py-1 font-pixel text-white"
              >
                {t(terminationKey(over.termination))}
              </p>
            )}
            {check && over === null && (
              <p
                aria-live="polite"
                className="pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded bg-black/80 px-3 py-1 font-pixel text-white"
              >
                {t('game.check')}
              </p>
            )}
          </div>

          <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:gap-6 lg:[grid-area:right]">
            <div className="[grid-area:friends] lg:max-h-full lg:overflow-y-auto">
              <Panel title={t('friends.online')}>
                {onlineFriends.length === 0 && <p>{t('friends.noneOnline')}</p>}
                {onlineFriends.map((friend) => (
                  <ListRow key={friend.id} type="friend" data={friend} />
                ))}
              </Panel>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
