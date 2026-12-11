import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import type { FriendsOverview, UserPublic } from '../api/types'
import Board from '../components/Board'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'
import { START_FEN, movePiece } from '../chess/fen'

// The game page. For now: one board you can move the white pieces on, without the server.
// Later: the position and my color come from the server, and moves are sent to it.
export function GamePage() {
  const { t } = useTranslation()
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
  const [friends, setFriends] = useState<UserPublic[]>([])
  const [fen, setFen] = useState(START_FEN)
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

  function handleMove(uci: string) {
    setFen(movePiece(fen, uci)) // TEMPORARY: later socket.emit('move', uci) instead
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      {/* Same layout as the Lobby. Phone: one column. PC (md and wider): 2 columns, friends on the right. */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 p-4 md:grid-cols-[1fr_320px] md:p-8">
        <div className="flex justify-end">
          <Board fen={fen} myColor="white" onMove={handleMove} />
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
      </main>

      <Footer />
    </div>
  )
}
