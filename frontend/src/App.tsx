import { useEffect, useState } from 'react'
import { Button } from './components/Button'

// Placeholder: shows that the app runs and reaches the backend through /api.
// Replace it with the real app.
export default function App() {
  const [backend, setBackend] = useState('checking…')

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
      <Button text="Find a game" color="yellow" />
      <Button text="Challenge" color="pink" />
      <Button text="Watch" color="white" />
      <Button text="Remove friend" color="orange" />
    </main>
  )
}
