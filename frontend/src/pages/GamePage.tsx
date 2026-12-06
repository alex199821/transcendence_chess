import Board from '../components/Board'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { START_FEN } from '../chess/fen'

// The game page. For now: only the board in the start position.
// Later: player cards, move list, Resign button, and the real position from the server.
export function GamePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="mx-auto flex w-full max-w-6xl flex-1 justify-center p-4 md:p-8">
        <Board fen={START_FEN} />
      </main>

      <Footer />
    </div>
  )
}
