import { useEffect, useState } from 'react'
import type { GameSummary, LiveGame, UserPublic } from './api/types'
import { Alert } from './components/Alert'
import { Avatar } from './components/Avatar'
import { LanguageSwitcher, type Language } from './components/LanguageSwitcher'
import { ListRow } from './components/ListRow'
import { PlayerCard } from './components/PlayerCard'
import { ResultTag } from './components/ResultTag'
import { Button } from './components/Button'
import { Input } from './components/Input'
import { Panel } from './components/Panel'
import Board from './components/Board'
import { START_FEN } from './chess/fen'

// Example data, shaped like what the backend sends.
const rook: UserPublic = { id: 1, display_name: 'rook_lover', avatar_url: '', elo: 1188, online: true }
const queen: UserPublic = { id: 2, display_name: 'pixel_queen', avatar_url: '', elo: 1240, online: false }
const liveGame: LiveGame = { id: 7, white: queen, black: rook, started_at: '2026-12-05T18:00:00Z', move_count: 14, spectators: 3 }
const pastGame: GameSummary = { id: 3, white: queen, black: rook, result: '1-0', termination: 'checkmate', ended_at: '2026-11-27T20:00:00Z' }

// Placeholder: shows that the app runs and reaches the backend through /api.
// For now it is also our test page for the components. Replace it with the real app.
export default function App() {
  const [backend, setBackend] = useState('checking…')
  const [name, setName] = useState('')
  const [language, setLanguage] = useState<Language>('en')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setBackend(data.status))
      .catch(() => setBackend('not reachable'))
  }, [])

  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Frontend is running</h1>
      <p className="mt-2">Backend: {backend}</p>
      <div className="mt-4">
        <Board fen={START_FEN} />
      </div>
      <div className="mt-4 flex flex-wrap gap-4">
        <Button variant="primary" icon="search">Find a game</Button>
        <Button variant="secondary" icon="eye">Watch</Button>
        <Button variant="social">Challenge</Button>
        <Button variant="danger" icon="flag">Resign</Button>
        <Button variant="primary" disabled>Find a game</Button>
      </div>
      <div className="mt-8 flex max-w-xl flex-col gap-4">
        <Input label="Display name" value={name} onChange={setName} hint="3–20 characters: letters, digits, _ or -" />
        <Input label="Display name" value="pixel_queen" onChange={setName} error="Use 3–20 letters, digits, _ or -" />
        <Input label="Display name" value="pixel_queen" onChange={setName} disabled />
        <Panel title="Online friends">
          <p>No friends online right now. Find players to add friends.</p>
        </Panel>
        <Alert type="info" icon="draw" message="Your opponent offers a draw." onAccept={() => {}} onDecline={() => {}} />
        <Alert type="warning" icon="logout" message="Opponent left the game. They have 60 s to come back." />
        <Alert type="success" icon="trophy" message="You won by checkmate." />
        <div className="flex items-end gap-4">
          <Avatar username="pixel_queen" size="s" status="online" />
          <Avatar username="pixel_queen" size="m" status="offline" />
          <Avatar username="pixel_queen" size="l" status="in-game" />
          <ResultTag result="win" />
          <ResultTag result="loss" />
          <ResultTag result="draw" />
          <ResultTag result="live" />
          <LanguageSwitcher value={language} onChange={setLanguage} />
        </div>
        <PlayerCard username="rook_lover" elo={1188} side="black" toMove />
        <PlayerCard username="pixel_queen" elo={1240} side="white" toMove={false} />
        <div>
          <ListRow type="friend" data={rook} onAction={() => {}} />
          <ListRow type="live-game" data={liveGame} onAction={() => {}} />
          <ListRow type="match" data={pastGame} myId={2} />
        </div>
      </div>
    </main>
  )
}
