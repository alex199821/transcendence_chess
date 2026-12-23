import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { usePlayerStatus, withStatus } from '../api/playerStatus'
import { connectSocket, socket } from '../api/socket'
import type { FriendsOverview, LiveGame, UserMe, UserPublic } from '../api/types'
import { pieceImage } from '../chess/pieceImages'
import { usePieceSet } from '../chess/pieceSet'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'
import { RainbowText } from '../components/RainbowText'

// ---------------------------------------------------------------------------
// The whole page: header, Play box, online friends, live games, footer.
// ---------------------------------------------------------------------------
export function LobbyPage() {
  const { t } = useTranslation()
  // 1. The page's memory. It starts empty and is filled by load() below.
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  usePlayerStatus((status) => setFriends((list) => withStatus(list, status)))
  const [liveGames, setLiveGames] = useState<LiveGame[]>([])
  // A translation key, so the message follows the language ('' = no error).
  const [error, setError] = useState<'' | 'errors.reload' | 'errors.network'>('')
  const navigate = useNavigate()

  // 2. Load who I am and my friends once, when the page opens.
  useEffect(() => {
    async function load() {
      try {
        const meResponse = await fetch('/api/auth/me')
        const user: UserMe | null | undefined = meResponse.ok ? await meResponse.json() : undefined
        if (user === null) {
          navigate('/') // not logged in: back to the Login page
          return
        }
        connectSocket() // logged in: now the game server accepts our live connection
        const friendsResponse = await fetch('/api/friends')
        if (user === undefined || !friendsResponse.ok) {
          setError('errors.reload')
          return
        }
        setMe(user)
        const overview: FriendsOverview = await friendsResponse.json()
        setFriends(overview.friends)
      } catch {
        setError('errors.network')
      }
    }
    load()
  }, [navigate])

  // 3. The live games list: load it now, and again every time the server says it changed.
  useEffect(() => {
    let active = true // false once we left the page: then late answers are ignored
    let latest = 0 // number of the newest request: an older answer that comes late is ignored

    async function loadLiveGames() {
      const request = ++latest
      try {
        const response = await fetch('/api/games/live')
        if (!active || request !== latest) return
        if (!response.ok) {
          setError('errors.reload')
          return
        }
        const games: LiveGame[] = await response.json()
        if (active && request === latest) setLiveGames(games)
      } catch {
        if (active) setError('errors.network')
      }
    }

    // Join the lobby room on every (re)connect: when the connection drops, the server
    // forgets the room, and we may have missed changes meanwhile, so load the list again too.
    function onConnect() {
      socket.emit('join_lobby')
      loadLiveGames()
    }

    socket.on('connect', onConnect)
    socket.on('live_games_changed', loadLiveGames)
    if (socket.connected) onConnect() // already connected (came from another page)
    else loadLiveGames() // not connected yet: show the list now, onConnect joins the room later

    // Leaving the page: stop the updates.
    return () => {
      active = false
      socket.off('connect', onConnect)
      socket.off('live_games_changed', loadLiveGames)
      if (socket.connected) socket.emit('leave_lobby')
    }
  }, [])

  const onlineFriends = friends.filter((friend) => friend.online)

  // 4. What it shows.
  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      {/* Phone: one column. PC (md and wider): 2 columns, friends on the right. */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 p-4 md:grid-cols-[1fr_320px] md:p-8">
        {error && (
          <div className="md:col-span-2">
            <Alert type="warning" message={t(error)} />
          </div>
        )}

        {/* The two play boxes, one under the other. auto-rows-fr = both rows equally tall. */}
        <div className="grid auto-rows-fr gap-6">
          <PlayBox />
          <OfflineBox />
        </div>

        <div className="md:row-span-2">
          <Panel title={t('friends.online')}>
            {onlineFriends.length === 0 && <p>{t('friends.noneOnline')}</p>}
            {/* TODO (later): pass onAction to show the Challenge button, once the backend can send challenges. */}
            {onlineFriends.map((friend) => (
              <ListRow key={friend.id} type="friend" data={friend} />
            ))}
          </Panel>
        </div>

        <Panel title={t('liveGames.title')}>
          {liveGames.length === 0 && <p>{t('liveGames.none')}</p>}
          {liveGames.map((game) => {
            // My own game: I play it, so the button takes me back to it instead of watching.
            const mine = me !== null && (game.white.id === me.id || game.black.id === me.id)
            return (
              <ListRow
                key={game.id}
                type="live-game"
                data={game}
                onAction={() => navigate(mine ? '/game' : `/watch/${game.id}`)}
              />
            )
          })}
        </Panel>
      </main>

      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------------------
// The yellow Play box. Three looks: "Play now", "Searching_" while we wait for an
// opponent, and "Back to the game" if we're already in a running game.
// ---------------------------------------------------------------------------
function PlayBox() {
  usePieceSet() // the two kings follow the piece set (pawn button in the header)
  const { t } = useTranslation(['lobby', 'common'])
  const [searching, setSearching] = useState(false)
  const [inGame, setInGame] = useState(false) // already playing (e.g. after a reload or in another tab)
  const searchingRef = useRef(false) // the same as `searching`, readable in the clean-up below
  const navigate = useNavigate()

  useEffect(() => {
    // The server found an opponent: the game starts, open it.
    function onGameStarted() {
      navigate('/game')
    }
    // Answer to "am I in a game?": yes.
    function onGameResumed() {
      setInGame(true)
    }
    // On every connect: the first one, and each time the network comes back.
    function onConnect() {
      socket.emit('rejoin_game', () => {}) // "am I in a game?" If yes, the server sends game_resumed.
      if (searchingRef.current) socket.emit('find_game') // the server forgot our search: search again
    }
    socket.on('connect', onConnect)
    socket.on('game_started', onGameStarted)
    socket.on('game_resumed', onGameResumed)
    if (socket.connected) onConnect() // already connected (came from another page)

    return () => {
      socket.off('connect', onConnect)
      socket.off('game_started', onGameStarted)
      socket.off('game_resumed', onGameResumed)
      if (searchingRef.current) socket.emit('cancel_search') // left the Lobby while searching
    }
  }, [navigate])

  function startSearch() {
    socket.emit('find_game') // wait for an opponent; 'game_started' comes when one is found
    searchingRef.current = true
    setSearching(true)
  }
  function cancelSearch() {
    socket.emit('cancel_search')
    searchingRef.current = false
    setSearching(false)
  }

  if (inGame) {
    return (
      <section className="flex flex-col gap-4 border-3 border-black bg-yellow-100 p-6">
        <h1 className="font-heading text-3xl"><RainbowText text={t('playNow')} /></h1>
        <p className="text-sm">{t('inGameText')}</p>
        <div>
          <Button variant="primary" onClick={() => navigate('/game')}>
            {t('backToGame')}
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4 border-3 border-black bg-yellow-100 p-6">
      <div className="flex items-start justify-between gap-4">
        <h1 className="font-heading text-3xl"><RainbowText text={searching ? t('searching') : t('playNow')} /></h1>
        <div className="flex shrink-0 gap-1">
          <img src={pieceImage('white', 'king')} alt="" className="size-8" />
          <img src={pieceImage('black', 'king')} alt="" className="size-8" />
        </div>
      </div>
      <p className="text-sm">
        {searching ? t('searchingText') : t('playText')}
      </p>
      <div>
        {searching ? (
          <Button variant="secondary" icon="close" onClick={cancelSearch}>
            {t('common:actions.cancel')}
          </Button>
        ) : (
          <Button variant="primary" icon="search" onClick={startSearch}>
            {t('common:actions.findGame')}
          </Button>
        )}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// The "Play offline" box, same look as the Play box: a game on this device,
// two people at one board.
// ---------------------------------------------------------------------------
function OfflineBox() {
  usePieceSet() // the two kings follow the piece set (pawn button in the header)
  const { t } = useTranslation('lobby')
  const navigate = useNavigate()

  function playLocal() {
    navigate('/local-game')
  }

  return (
    <section className="flex flex-col gap-4 border-3 border-black bg-yellow-100 p-6">
      <div className="flex items-start justify-between gap-4">
        <h2 className="font-heading text-3xl"><RainbowText text={t('playOffline')} /></h2>
        <div className="flex shrink-0 gap-1">
          <img src={pieceImage('white', 'king')} alt="" className="size-8" />
          <img src={pieceImage('black', 'king')} alt="" className="size-8" />
        </div>
      </div>
      <p className="text-sm">{t('offlineText')}</p>
      <div>
        <Button variant="primary" icon="friends" onClick={playLocal}>
          {t('local')}
        </Button>
      </div>
    </section>
  )
}
