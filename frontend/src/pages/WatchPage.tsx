import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { connectSocket, socket, type GameOver, type GamePlayer, type GameState, type Watching } from '../api/socket'
import { useMe } from '../api/useMe'
import { Alert } from '../components/Alert'
import Board from '../components/Board'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Panel } from '../components/Panel'
import { PlayerBar } from '../components/PlayerBar'
import { START_FEN, type PieceColor } from '../chess/fen'
import { terminationKey } from '../chess/termination'

// Where watching is at:
//   loading  = we asked the server to watch, no answer yet
//   watching = the game is running, every move comes in
//   over     = the game ended while we watched
//   notLive  = the game is not running (ended before, or a wrong address)
type Status = 'loading' | 'watching' | 'over' | 'notLive'

// The game id from the address: "/watch/7" -> 7. null if it's not a whole number
// (e.g. "/watch/abc"). The server only accepts a number, so then we don't ask it at all.
function parseGameId(text: string | undefined): number | null {
  if (text === undefined || !/^\d+$/.test(text)) return null
  const id = Number(text)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

// Watch someone else's game, live. Address: /watch/<game id> (the Watch button in the Lobby).
// Everything comes from the game server (watch_game in backend/app/sockets.py):
// first the whole game ("watching"), then every move ("game_state") and the end ("game_over").
// We only look: the board can't be moved.
export function WatchPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const me = useMe() // not logged in: useMe sends us to the Login page
  const id = parseGameId(useParams().gameId)

  const [status, setStatus] = useState<Status>(id === null ? 'notLive' : 'loading')
  const [players, setPlayers] = useState<{ white: GamePlayer; black: GamePlayer } | null>(null)
  const [fen, setFen] = useState(START_FEN)
  const [turn, setTurn] = useState<PieceColor>('white') // whose move it is
  const [over, setOver] = useState<GameOver | null>(null) // how the game ended
  const [networkError, setNetworkError] = useState(false)

  // Logged in: now the game server accepts our live connection.
  useEffect(() => {
    if (me !== null) connectSocket()
  }, [me])

  // Follow the game while this page is open.
  useEffect(() => {
    if (id === null) return
    const gameId = id // a copy that TypeScript knows is a number inside the functions below
    let ended = false // the game ended while we watched: no need to ask again

    // The server also sends us the moves of OUR OWN game (if we play one in another tab),
    // so every handler first checks that the message is about the game we watch.
    function showState(state: GameState) {
      if (state.game_id !== gameId) return
      setFen(state.fen)
      setTurn(state.turn)
    }

    function onWatching(data: Watching) {
      if (data.game_id !== gameId) return
      setPlayers({ white: data.white, black: data.black })
      showState(data)
      setStatus('watching')
    }

    function onGameOver(data: GameOver) {
      if (data.game_id !== gameId) return
      ended = true
      showState(data)
      setOver(data)
      setStatus('over')
    }

    // The game isn't running. If we saw it end, keep showing the result instead.
    const onWatchRejected = () => setStatus((s) => (s === 'over' ? s : 'notLive'))

    // Ask to watch on every (re)connect: when the connection drops, the server forgets
    // that we were watching. Not needed any more once the game is over.
    function onConnect() {
      setNetworkError(false)
      if (!ended) socket.emit('watch_game', gameId)
    }
    const onConnectError = () => setNetworkError(true)

    socket.on('connect', onConnect)
    socket.on('connect_error', onConnectError)
    socket.on('watching', onWatching)
    socket.on('watch_rejected', onWatchRejected)
    socket.on('game_state', showState)
    socket.on('game_over', onGameOver)
    if (socket.connected) onConnect() // already connected (came from another page)

    // Leaving the page: stop following the game and stop listening.
    return () => {
      socket.off('connect', onConnect)
      socket.off('connect_error', onConnectError)
      socket.off('watching', onWatching)
      socket.off('watch_rejected', onWatchRejected)
      socket.off('game_state', showState)
      socket.off('game_over', onGameOver)
      if (socket.connected) socket.emit('stop_watching', gameId)
    }
  }, [id])

  const turnName = players?.[turn].display_name

  // "<name> wins!" or "Draw." for the end of the game.
  function resultText(result: GameOver): string {
    if (result.winner_id === null) return t('game.draw')
    const winner = result.winner_id === players?.white.id ? players.white : players?.black
    return t('watch.wins', { name: winner?.display_name ?? '' })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      {/* Phone: one column. PC (lg and wider): the board on the left, the info box on the right. */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-[minmax(0,1fr)] content-start gap-6 p-4 lg:grid-cols-[minmax(0,560px)_1fr] lg:p-8">
        {/* The board with a player above and below it. White is always at the bottom. */}
        <div className="flex flex-col gap-4">
          <div className="w-fit max-w-full">
            <PlayerBar name={players?.black.display_name ?? t('side.black')} elo={players?.black.elo} side="black" />
          </div>
          <Board fen={fen} myColor="white" orientation="white" disabled onMove={() => {}} />
          <div className="w-fit max-w-full">
            <PlayerBar name={players?.white.display_name ?? t('side.white')} elo={players?.white.elo} side="white" />
          </div>
        </div>

        <div>
          <Panel title={t('watch.title')}>
            <div className="flex flex-col gap-4 wrap-anywhere">
              {networkError && <Alert type="warning" message={t('errors.network')} />}

              {status === 'loading' && <p>{t('game.loading')}</p>}

              {status === 'watching' && (
                // aria-live: screen readers read it out when it changes.
                <p aria-live="polite" className="font-pixel text-xl font-semibold">
                  {t('watch.toMove', { name: turnName ?? t(`side.${turn}`) })}
                </p>
              )}

              {status === 'over' && over && (
                <div aria-live="polite">
                  <p className="font-pixel text-xl font-semibold">{resultText(over)}</p>
                  <p className="text-sm">{t(terminationKey(over.termination))}</p>
                </div>
              )}

              {status === 'notLive' && <p>{t('watch.notLive')}</p>}

              {(status === 'over' || status === 'notLive') && (
                <div>
                  <Button variant="primary" onClick={() => navigate('/lobby')}>
                    {t('game.backToLobby')}
                  </Button>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </main>

      <Footer />
    </div>
  )
}
