import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { usePlayerStatus, withStatus } from '../api/playerStatus'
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
import { START_FEN, type PieceColor } from '../chess/fen'
import { useLockPieceSet, usePieceSet, type PieceSet } from '../chess/pieceSet'
import { terminationKey } from '../chess/termination'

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
  | { kind: 'opponentLeft'; deadline: number | null } // until when they may come back (Date.now() time); null = unknown
  | { kind: 'opponentBack' }
  | { kind: 'network' }

// When the opponent leaves, the server gives them a fixed time to come back. We save until when
// (in the browser, per game), so the countdown is still right after a reload of this page.
// The server doesn't send this in game_resumed, so the browser has to remember it itself.
const deadlineKey = (gameId: number) => `opponentLeftUntil:${gameId}`

function saveDeadline(gameId: number, deadline: number) {
  try {
    localStorage.setItem(deadlineKey(gameId), String(deadline))
  } catch {
    // Storage blocked: the countdown still works until the page is reloaded.
  }
}

function loadDeadline(gameId: number): number | null {
  try {
    const value = Number(localStorage.getItem(deadlineKey(gameId)))
    return value > Date.now() ? value : null // a deadline in the past is no use
  } catch {
    return null
  }
}

function clearDeadline(gameId: number) {
  try {
    localStorage.removeItem(deadlineKey(gameId))
  } catch {
    // nothing to clean up
  }
}

// The online game. Everything comes from the game server (backend/app/sockets.py):
// who plays which color, the position after every move, and the end of the game.
// We only send our moves; the server checks the rules.
export function GamePage() {
  const { t } = useTranslation()
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  usePlayerStatus((status) => setFriends((list) => withStatus(list, status)))
  const navigate = useNavigate()

  const [status, setStatus] = useState<Status>('loading')
  useLockPieceSet(status === 'playing') // no switching the piece set while a game runs
  const [players, setPlayers] = useState<{ white: GamePlayer; black: GamePlayer } | null>(null)
  const [fen, setFen] = useState(START_FEN)
  const [turn, setTurn] = useState<PieceColor>('white') // whose move it is
  const [check, setCheck] = useState(false) // the side to move is in check
  const [over, setOver] = useState<GameOver | null>(null) // how the game ended
  const [notice, setNotice] = useState<Notice | null>(null)
  const [gameId, setGameId] = useState<number | null>(null)
  const gameIdRef = useRef<number | null>(null) // the same, readable inside the socket listeners
  const [now, setNow] = useState(() => Date.now()) // for the "N s to come back" countdown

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
    // A new position: draw it.
    function showState(state: GameState) {
      gameIdRef.current = state.game_id
      setGameId(state.game_id)
      setFen(state.fen)
      setTurn(state.turn)
      setCheck(state.check)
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
      showState({ game_id: data.game_id, fen: START_FEN, turn: 'white', last_move: null, check: false })
      setOver(null)
      setNotice(null)
      setStatus('playing')
    }

    // Someone moved (us or the opponent).
    function onGameState(state: GameState) {
      showState(state)
      setNotice((n) => (n?.kind === 'rejected' ? null : n)) // a refused move is old news now
    }

    function onGameOver(data: GameOver) {
      clearDeadline(data.game_id)
      showState(data)
      setOver(data)
      setStatus('over')
      setNotice(null)
    }

    // The server refused our move: show the reason. The board never moved (moves are sent
    // only), so there is nothing to undo.
    function onMoveRejected(data: MoveRejected) {
      setNotice({ kind: 'rejected', reason: data.reason })
    }

    // The opponent closed the game: they have `seconds` to come back. Remember until when.
    function onOpponentLeft(data: { seconds: number }) {
      const deadline = Date.now() + data.seconds * 1000
      if (gameIdRef.current !== null) saveDeadline(gameIdRef.current, deadline)
      setNow(Date.now())
      setNotice({ kind: 'opponentLeft', deadline })
    }
    function onOpponentBack() {
      if (gameIdRef.current !== null) clearDeadline(gameIdRef.current)
      setNotice({ kind: 'opponentBack' })
    }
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

    // Tell the server this tab shows the game page. Leaving the page (not only the site) counts as
    // leaving the game. Again after a reconnect: a new connection doesn't know it yet.
    const onConnect = () => socket.emit('open_game_page')
    socket.on('connect', onConnect)
    socket.emit('open_game_page')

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
      socket.off('connect', onConnect)
      socket.emit('close_game_page')
    }
  }, [])

  const onlineFriends = friends.filter((friend) => friend.online)

  // My color: the side whose player id is mine. Until we know, white.
  const myColor: PieceColor = players !== null && me !== null && players.black.id === me.id ? 'black' : 'white'
  const myPlayer = players?.[myColor]
  const opponent = players?.[myColor === 'white' ? 'black' : 'white']
  // Piece designs: my pieces in the set I chose (pawn button), the opponent's in the set they
  // chose (sent by the server as piece_set; classic as long as it doesn't send one).
  const mySet = usePieceSet()
  const opponentSet: PieceSet = opponent?.piece_set === 'heavenHell' ? 'heavenHell' : 'classic'
  const pieceSets: Record<PieceColor, PieceSet> =
    myColor === 'white' ? { white: mySet, black: opponentSet } : { white: opponentSet, black: mySet }
  const myTurn = status === 'playing' && turn === myColor
  const opponentId = me !== null ? (opponent?.id ?? null) : null // only once we know which side is mine

  // Back in a running game (e.g. after a reload): is the opponent still gone? The server doesn't
  // tell us in game_resumed, so we ask whether they're online. If not, show the "left" message
  // again, with the countdown we saved when they left (or without seconds if we don't know it).
  const playing = status === 'playing'
  useEffect(() => {
    if (!playing || opponentId === null || gameId === null) return
    let cancelled = false
    async function checkOpponent() {
      try {
        const response = await fetch(`/api/users/${opponentId}`)
        if (!response.ok || cancelled) return
        const user: UserPublic = await response.json()
        if (cancelled || gameId === null) return
        if (user.online) {
          clearDeadline(gameId) // they're here: an old saved deadline is no use any more
          return
        }
        setNow(Date.now())
        // Keep a message we already have (e.g. opponent_left came while we were asking).
        setNotice((n) => (n?.kind === 'opponentLeft' ? n : { kind: 'opponentLeft', deadline: loadDeadline(gameId) }))
      } catch {
        // Can't ask: just show the game as it is.
      }
    }
    checkOpponent()
    return () => {
      cancelled = true
    }
  }, [playing, opponentId, gameId])

  // While the opponent is gone: count the seconds down once a second.
  const counting = notice?.kind === 'opponentLeft' && notice.deadline !== null
  useEffect(() => {
    if (!counting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [counting])
  const opponentGone = notice?.kind === 'opponentLeft'

  function handleMove(uci: string) {
    socket.emit('move', uci)
  }

  function resign() {
    if (window.confirm(t('game.resignConfirm'))) socket.emit('resign')
  }

  function noticeText(n: Notice): string {
    if (n.kind === 'rejected') return t(`game.rejected.${n.reason}`)
    if (n.kind === 'opponentLeft') {
      if (n.deadline === null) return t('game.opponentAway') // gone, but we don't know since when
      return t('game.opponentLeft', { seconds: Math.max(0, Math.ceil((n.deadline - now) / 1000)) })
    }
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
            Phone:  opponent / board / you / friends / fold   (one column, top to bottom)
            PC:     left | board | right   (one row)
          On PC the grid is exactly as tall as the board: min(560px, the height of <main>).
          The middle column is just as wide, so the board is a square, and the two side columns
          share the rest equally, so the board stays exactly in the middle.
        */}
        <div
          className="grid w-full grid-cols-[minmax(0,1fr)] gap-6 [grid-template-areas:'opponent''board''you''friends''fold']
            lg:h-[min(560px,100cqh)] lg:grid-cols-[minmax(0,1fr)_min(560px,100cqh)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]
            lg:[grid-template-areas:'left_board_right']"
        >
          {/* LEFT column. `contents` on phones: its children become rows of the grid above
              (so the opponent can be above the board). On PC it's one column: opponent on top,
              me at the bottom (lined up with the board's top and bottom edge). */}
          <div className="contents lg:flex lg:min-h-0 lg:flex-col lg:justify-between lg:gap-6 lg:[grid-area:left]">
            {/* The player windows only take the space they need. lg:ml-auto pushes them to the
                right, next to the board. */}
            <div className="w-fit max-w-full [grid-area:opponent] lg:ml-auto">
              <PlayerBar
                name={opponent?.display_name ?? t('game.opponent')}
                elo={opponent?.elo}
                side={myColor === 'white' ? 'black' : 'white'}
              />
            </div>

            <div className="w-fit max-w-full [grid-area:you] lg:ml-auto">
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
            <Board
              fen={fen}
              myColor={myColor}
              orientation={myColor}
              disabled={!myTurn}
              onMove={handleMove}
              pieceSets={pieceSets}
            />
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
                {t('game.controls')}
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
                    {/* "Your opponent is thinking…" is wrong while they're gone: the message above says it. */}
                    {(myTurn || !opponentGone) && (
                      <p aria-live="polite" className="font-pixel text-xl font-semibold">
                        {myTurn ? t('game.yourTurn') : t('game.theirTurn')}
                      </p>
                    )}
                    {myTurn && check && (
                      <p aria-live="polite" className="font-pixel text-xl font-semibold text-red-600">
                        {t('game.check')}
                      </p>
                    )}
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
                        {t(terminationKey(over.termination))}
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