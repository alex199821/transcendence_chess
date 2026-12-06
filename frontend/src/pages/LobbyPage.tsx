import { useEffect, useState } from 'react'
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
  // 1. The page's memory. It starts empty and is filled by load() below.
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  const [liveGames, setLiveGames] = useState<LiveGame[]>([])
  const [error, setError] = useState('') // '' = no error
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
          setError('Something went wrong. Please reload the page.')
          return
        }
        setMe(await meResponse.json())
        const overview: FriendsOverview = await friendsResponse.json()
        setFriends(overview.friends)
        setLiveGames(await gamesResponse.json())
      } catch {
        setError('Cannot reach the server.')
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
      <Header username={me?.display_name} />

      {/* Phone: one column. PC (md and wider): 2 columns, friends on the right. */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 p-4 md:grid-cols-[1fr_320px] md:p-8">
        {error && (
          <div className="md:col-span-2">
            <Alert type="warning" message={error} />
          </div>
        )}

        <PlayBox />

        <div className="md:row-span-2">
          <Panel title="Online friends">
            {onlineFriends.length === 0 && <p>No friends online right now.</p>}
            {/* TODO (later): pass onAction to show the Challenge button, once the backend can send challenges. */}
            {onlineFriends.map((friend) => (
              <ListRow key={friend.id} type="friend" data={friend} />
            ))}
          </Panel>
        </div>

        <Panel title="Live games">
          {liveGames.length === 0 && <p>No games running right now.</p>}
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
        <h1 className="font-heading text-3xl">{searching ? 'Searching_' : 'Play now'}</h1>
        <div className="flex shrink-0 gap-1">
          <img src={pieceImage('white', 'king')} alt="" className="size-8" />
          <img src={pieceImage('black', 'king')} alt="" className="size-8" />
        </div>
      </div>
      <p className="text-sm">
        {searching
          ? 'Waiting for an opponent. You can keep browsing; the game opens as soon as someone joins.'
          : 'We pair you with the next player who is looking for a game. Games have no time limit.'}
      </p>
      <div>
        {searching ? (
          <Button variant="secondary" icon="close" onClick={cancelSearch}>
            Cancel
          </Button>
        ) : (
          <Button variant="primary" icon="search" onClick={startSearch}>
            Find a game
          </Button>
        )}
      </div>
    </section>
  )
}
