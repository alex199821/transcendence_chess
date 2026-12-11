import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import type { FriendsOverview, LiveGame, UserPublic } from '../api/types'
import { pieceImage } from '../chess/pieceImages'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'

// ---------------------------------------------------------------------------
// The whole page: header, Play box, online friends, live games, footer.
// ---------------------------------------------------------------------------
export function LobbyPage() {
  const { t } = useTranslation()
  // 1. The page's memory. It starts empty and is filled by load() below.
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  const [liveGames, setLiveGames] = useState<LiveGame[]>([])
  // A translation key, so the message follows the language ('' = no error).
  const [error, setError] = useState<'' | 'errors.reload' | 'errors.network'>('')
  const navigate = useNavigate()

  // 2. Load the data from the backend once, when the page opens.
  useEffect(() => {
    async function load() {
      try {
        const meResponse = await fetch('/api/auth/me')
        if (meResponse.status === 401) {
          navigate('/') // not logged in: back to the Login page
          return
        }
        const friendsResponse = await fetch('/api/friends')
        const gamesResponse = await fetch('/api/games/live')
        if (!meResponse.ok || !friendsResponse.ok || !gamesResponse.ok) {
          setError('errors.reload')
          return
        }
        setMe(await meResponse.json())
        const overview: FriendsOverview = await friendsResponse.json()
        setFriends(overview.friends)
        setLiveGames(await gamesResponse.json())
      } catch {
        setError('errors.network')
      }
    }
    load()
    // TODO (later): refresh the live games when the server sends the socket
    // event "live_games_changed" (needs socket.io-client, see backend/app/sockets.py).
  }, [navigate])

  const onlineFriends = friends.filter((friend) => friend.online)

  // 3. What it shows.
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

        <PlayBox />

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
          {/* TODO (Game page teammate): pass onAction to show the Watch button and open the game. */}
          {liveGames.map((game) => (
            <ListRow key={game.id} type="live-game" data={game} />
          ))}
        </Panel>
      </main>

      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------------------
// The yellow Play box. Two looks: "Play now" and, while searching, "Searching_".
// ---------------------------------------------------------------------------
function PlayBox() {
  const { t } = useTranslation(['lobby', 'common'])
  const [searching, setSearching] = useState(false)
  const navigate = useNavigate()

  // TODO (Game page teammate): connect these two to the server with socket.io:
  //   startSearch:  socket.emit('find_game')
  //   cancelSearch: socket.emit('cancel_search')
  //   and on the event 'game_started' go to the game page.
  function startSearch() {
    setSearching(true)
    navigate('/game') // TEMPORARY: go straight to the game. Step 4 waits for 'game_started' instead.
  }
  function cancelSearch() {
    setSearching(false)
  }

  return (
    <section className="flex flex-col gap-4 border-3 border-black bg-yellow-100 p-6">
      <div className="flex items-start justify-between gap-4">
        <h1 className="font-heading text-3xl">{searching ? t('searching') : t('playNow')}</h1>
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
