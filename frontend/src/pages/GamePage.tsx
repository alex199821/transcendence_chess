import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  connectSocket,
  socket,
  type GameOver,
  type GamePlayer,
  type GameResumed,
  type GameStarted,
  type GameState,
  type MoveRejected,
} from '../api/socket'
import type { FriendsOverview, UserPublic } from '../api/types'
import { Alert } from '../components/Alert'
import Board from '../components/Board'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'
import { PlayerBar } from '../components/PlayerBar'
import { Stopwatch } from '../components/Stopwatch'
import { START_FEN, movePiece, type PieceColor } from '../chess/fen'

// Where the game is at:
//   loading = asking the server "am I in a game?"
//   none    = not in a game (e.g. opened /game directly)
//   playing = a game is running
//   over    = the game ended
type Status = 'loading' | 'none' | 'playing' | 'over'

// A message shown above the game controls. We keep what happened (not the finished text),
// so the message follows a language switch.
type Notice =
  | { kind: 'rejected'; reason: MoveRejected['reason'] }
  | { kind: 'opponentLeft'; seconds: number }
  | { kind: 'opponentBack' }
  | { kind: 'network' }

// The ways a game can end that have their own text. Anything else shows "Game over".
const TERMINATIONS = [
  'checkmate',
  'stalemate',
  'insufficient_material',
  'seventyfive_moves',
  'fivefold_repetition',
  'fifty_moves',
  'threefold_repetition',
  'resignation',
  'abandoned',
] as const
type Termination = (typeof TERMINATIONS)[number]
const isTermination = (value: string): value is Termination => (TERMINATIONS as readonly string[]).includes(value)

// The online game. Everything comes from the game server (backend/app/sockets.py):
// who plays which color, the position after every move, and the end of the game.
// We only send our moves; the server checks the rules.
export function GamePage() {
  const { t } = useTranslation()
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  const navigate = useNavigate()

  const [status, setStatus] = useState<Status>('loading')
  const [players, setPlayers] = useState<{ white: GamePlayer; black: GamePlayer } | null>(null)
  const [fen, setFen] = useState(START_FEN)
  const [turn, setTurn] = useState<PieceColor>('white') // whose move it is
  const [over, setOver] = useState<GameOver | null>(null) // how the game ended
  const [notice, setNotice] = useState<Notice | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null) // time of the first move
  const [stoppedAt, setStoppedAt] = useState<number | null>(null) // time the game ended
  // The last position the server sent. If the server refuses a move, the board goes back to it.
  const serverFen = useRef(START_FEN)

  // Load who is logged in, once, when the page opens.
  useEffect(() => {
    async function loadMe() {
      try {
        const response = await fetch('/api/auth/me')
        if (response.status === 401) {
          navigate('/') // not logged in: back to the Login page
          return
        }
        connectSocket() // logged in: now the game server accepts our live connection
        if (response.ok) setMe(await response.json())
        const friendsResponse = await fetch('/api/friends')
        if (friendsResponse.ok) {
          const overview: FriendsOverview = await friendsResponse.json()
          setFriends(overview.friends)
        }
      } catch {
        setNotice({ kind: 'network' })
        setStatus((s) => (s === 'loading' ? 'none' : s))
      }
    }
    loadMe()
  }, [navigate])

  // Listen to the game server while this page is open.
  useEffect(() => {
    // A new position: draw it. The first move starts the stopwatch.
    function showState(state: GameState) {
      serverFen.current = state.fen
      setFen(state.fen)
      setTurn(state.turn)
      if (state.last_move !== null) setStartedAt((s) => s ?? Date.now())
    }

    // Back in a running game (we asked with rejoin_game): players + position.
    function onGameResumed(data: GameResumed) {
      setPlayers({ white: data.white, black: data.black })
      showState(data)
      setStatus('playing')
    }

    // A new game started while this page is open (e.g. searching in another tab).
    function onGameStarted(data: GameStarted) {
      setPlayers({ white: data.white, black: data.black })
      showState({ game_id: data.game_id, fen: START_FEN, turn: 'white', last_move: null })
      setOver(null)
      setNotice(null)
      setStartedAt(null)
      setStoppedAt(null)
      setStatus('playing')
    }

    // Someone moved (us or the opponent).
    function onGameState(state: GameState) {
      showState(state)
      setNotice((n) => (n?.kind === 'rejected' ? null : n)) // a refused move is old news now
    }

    function onGameOver(data: GameOver) {
      showState(data)
      setOver(data)
      setStatus('over')
      setStoppedAt(Date.now())
      setNotice(null)
    }

    // The server refused our move: put the piece back.
    function onMoveRejected(data: MoveRejected) {
      setFen(serverFen.current)
      setNotice({ kind: 'rejected', reason: data.reason })
    }

    const onOpponentLeft = (data: { seconds: number }) => setNotice({ kind: 'opponentLeft', seconds: data.seconds })
    const onOpponentBack = () => setNotice({ kind: 'opponentBack' })
    // The live connection doesn't work (server down, or not logged in).
    const onConnectError = () => {
      setNotice({ kind: 'network' })
      setStatus((s) => (s === 'loading' ? 'none' : s))
    }

    socket.on('game_resumed', onGameResumed)
    socket.on('game_started', onGameStarted)
    socket.on('game_state', onGameState)
    socket.on('game_over', onGameOver)
    socket.on('move_rejected', onMoveRejected)
    socket.on('opponent_left', onOpponentLeft)
    socket.on('opponent_back', onOpponentBack)
    socket.on('connect_error', onConnectError)

    // "Am I in a game?" If yes, game_resumed comes first. Then the server confirms it got the
    // question (the function below): if nothing came by then, we're not in a game.
    socket.emit('rejoin_game', () => setStatus((s) => (s === 'loading' ? 'none' : s)))

    return () => {
      socket.off('game_resumed', onGameResumed)
      socket.off('game_started', onGameStarted)
      socket.off('game_state', onGameState)
      socket.off('game_over', onGameOver)
      socket.off('move_rejected', onMoveRejected)
      socket.off('opponent_left', onOpponentLeft)
      socket.off('opponent_back', onOpponentBack)
      socket.off('connect_error', onConnectError)
    }
  }, [])

  const onlineFriends = friends.filter((friend) => friend.online)

  // My color: the side whose player id is mine. Until we know, white.
  const myColor: PieceColor = players !== null && me !== null && players.black.id === me.id ? 'black' : 'white'
  const myPlayer = players?.[myColor]
  const opponent = players?.[myColor === 'white' ? 'black' : 'white']
  const myTurn = status === 'playing' && turn === myColor

  // Our move: show it right away, and send it to the server. The server answers with the
  // new position for both players (or move_rejected, then the piece goes back).
  function handleMove(uci: string) {
    setFen(movePiece(fen, uci))
    socket.emit('move', uci)
  }

  function resign() {
    if (window.confirm(t('game.resignConfirm'))) socket.emit('resign')
  }

  function noticeText(n: Notice): string {
    if (n.kind === 'rejected') return t(`game.rejected.${n.reason}`)
    if (n.kind === 'opponentLeft') return t('game.opponentLeft', { seconds: n.seconds })
    if (n.kind === 'opponentBack') return t('game.opponentBack')
    return t('errors.network')
  }

  // "You won!" / "You lost." / "Draw." for the end of the game.
  function resultText(result: GameOver): string {
    if (result.winner_id === null) return t('game.draw')
    return result.winner_id === me?.id ? t('game.won') : t('game.lost')
  }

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
              <PlayerBar
                name={opponent?.display_name ?? t('game.opponent')}
                elo={opponent?.elo}
                side={myColor === 'white' ? 'black' : 'white'}
              />
            </div>

            {/* relative: the stopwatch inside is placed relative to this window. */}
            <section className="relative h-40 border-3 border-black bg-white p-4 text-sm [grid-area:info] lg:h-auto lg:min-h-0 lg:flex-1">
              {t('game.infoWindow')}
              {/* Stopwatch, exactly in the vertical middle of the window, on the right side:
                  top-1/2 puts its top edge at the middle, -translate-y-1/2 moves it up by half its own height. */}
              <div className="absolute top-1/2 right-4 -translate-y-1/2">
                <Stopwatch startedAt={startedAt} stoppedAt={stoppedAt} />
              </div>
            </section>

            <div className="w-fit [grid-area:you] lg:ml-auto">
              <PlayerBar
                name={myPlayer?.display_name ?? me?.display_name ?? ''}
                elo={myPlayer?.elo ?? me?.elo}
                avatar={me?.avatar_url}
                side={myColor}
              />
            </div>
          </div>

          {/* MIDDLE: the board from my side (my pieces at the bottom). I can only move on my turn. */}
          <div className="mx-auto w-full max-w-[560px] [grid-area:board] lg:size-full">
            <Board fen={fen} myColor={myColor} orientation={myColor} disabled={!myTurn} onMove={handleMove} />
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

              {/* The game controls: whose turn, Resign, the result. */}
              <div className="flex flex-col gap-4 p-4 lg:min-h-0 lg:overflow-y-auto">
                {notice && (
                  <Alert
                    type={notice.kind === 'opponentBack' ? 'info' : 'warning'}
                    message={noticeText(notice)}
                  />
                )}

                {status === 'loading' && <p>{t('game.loading')}</p>}

                {status === 'none' && (
                  <>
                    <p>{t('game.notInGame')}</p>
                    <div>
                      <Button variant="primary" onClick={() => navigate('/lobby')}>
                        {t('game.backToLobby')}
                      </Button>
                    </div>
                  </>
                )}

                {status === 'playing' && (
                  <>
                    {/* aria-live: screen readers read it out when it changes. */}
                    <p aria-live="polite" className="font-pixel text-xl font-semibold">
                      {myTurn ? t('game.yourTurn') : t('game.theirTurn')}
                    </p>
                    <div>
                      <Button variant="danger" icon="flag" onClick={resign}>
                        {t('actions.resign')}
                      </Button>
                    </div>
                  </>
                )}

                {status === 'over' && over && (
                  <>
                    <div aria-live="polite">
                      <p className="font-pixel text-xl font-semibold">{resultText(over)}</p>
                      <p className="text-sm">
                        {t(`game.termination.${isTermination(over.termination) ? over.termination : 'other'}`)}
                      </p>
                    </div>
                    <div>
                      <Button variant="primary" onClick={() => navigate('/lobby')}>
                        {t('game.backToLobby')}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </details>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
