import { useEffect, useState } from 'react'
import { Alert } from './components/Alert'
import { Button } from './components/Button'
import { Input } from './components/Input'
import { Panel } from './components/Panel'

// Placeholder: shows that the app runs and reaches the backend through /api.
// For now it is also our test page for the components. Replace it with the real app.
export default function App() {
  const [backend, setBackend] = useState('checking…')
  const [name, setName] = useState('')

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
      </div>
    </main>
  )
}
