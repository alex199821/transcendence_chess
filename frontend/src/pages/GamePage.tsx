import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { UserPublic } from '../api/types'
import Board from '../components/Board'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { START_FEN, movePiece } from '../chess/fen'

// The game page. For now: one board you can move the white pieces on, without the server.
// Later: the position and my color come from the server, and moves are sent to it.
export function GamePage() {
  const [me, setMe] = useState<UserPublic | null>(null) // null = not loaded yet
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
      } catch {
        // Server not reachable: the header just shows no avatar.
      }
    }
    loadMe()
  }, [navigate])

  function handleMove(uci: string) {
    setFen(movePiece(fen, uci)) // TEMPORARY: later socket.emit('move', uci) instead
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 justify-center p-4 md:p-8">
        <Board fen={fen} myColor="white" onMove={handleMove} />
      </main>

      <Footer />
    </div>
  )
}
