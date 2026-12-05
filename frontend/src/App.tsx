import { useEffect, useState } from 'react'
import { Button } from './components/Button'
import { TextInput } from './components/TextInput'

import SearchIcon from './assets/icons/search.svg?react'
import EyeIcon from './assets/icons/eye.svg?react'

// Placeholder: shows that the app runs and reaches the backend through /api.
// Replace it with the real app.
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
        <Button text="Find a game" color="yellow" icon={<SearchIcon />} />
        <Button text="Watch" color="white" icon={<EyeIcon />} />
        <Button text="Challenge" color="pink" />
        <Button text="Remove friend" color="orange" disabled />
      </div>
      <div className="mt-8 flex max-w-sm flex-col gap-4">
        <TextInput label="Display name" value={name} onChange={setName} hint="3–20 characters: letters, digits, _ or -" />
        <TextInput label="Display name" value="pixel_queen" onChange={setName} error="Use 3–20 letters, digits, _ or -" />
        <TextInput label="Display name" value="pixel_queen" onChange={setName} disabled />
      </div>
    </main>
  )
}
