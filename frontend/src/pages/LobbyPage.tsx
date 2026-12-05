import { Footer } from '../components/Footer'
import { Header } from '../components/Header'

// TODO: the real Lobby (Figma "Lobby – Desktop" / "Lobby – Mobile"). Coming next.
export function LobbyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 p-8">
        <h1 className="font-heading text-3xl">Lobby</h1>
        <p className="mt-2">You are logged in.</p>
      </main>
      <Footer />
    </div>
  )
}
