import { useState, type FormEvent } from 'react'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Input } from '../components/Input'

// ---------------------------------------------------------------------------
// The whole page: header, board, the box with the tabs, footer.
// ---------------------------------------------------------------------------
export function LoginPage() {
  // Which tab is open: the Log in form or the Register form.
  const [tab, setTab] = useState<'login' | 'register'>('login')

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex flex-1 items-start justify-center gap-16 px-4 py-8 md:items-center">
        {/* The board only shows on bigger screens (md = 768 px and wider). */}
        <div className="hidden size-80 items-center justify-center border-3 border-dashed border-gray-600 text-gray-600 md:flex">
          Board goes here (teammate's Board component)
        </div>

        <div className="flex w-full max-w-sm flex-col gap-4">
          <h1 className="font-heading text-3xl">Play chess live</h1>
          <p className="text-sm">
            Log in to find an opponent, challenge your friends or watch any game that is running right now.
          </p>

          <section className="border-3 border-black bg-white">
            <div className="flex gap-1 p-2">
              <button
                type="button"
                onClick={() => setTab('login')}
                className={`${tab === 'login' ? 'bg-black text-white' : ''} px-2 py-1 font-pixel text-sm`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => setTab('register')}
                className={`${tab === 'register' ? 'bg-black text-white' : ''} px-2 py-1 font-pixel text-sm`}
              >
                Register
              </button>
            </div>

            <div className="p-4">
              {/* Show the form of the open tab. LoginForm is defined below. */}
              {tab === 'login' ? <LoginForm /> : <p>Register form: coming next.</p>}
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}

function LoginForm() {
  // 1. The form's memory.
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('') // '' = no error
  const [loading, setLoading] = useState(false) // true while we wait for the server

  // 2. What happens when the form is sent (Enter key or the Log in button).
  async function handleSubmit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (response.ok) {
        // Logged in: the server has set a cookie. Later: go to the Lobby page.
        console.log('Logged in as', await response.json())
      } else if (response.status === 401) {
        setError('Wrong email or password.')
      } else {
        setError('Something went wrong. Please try again.')
      }
    } catch {
      setError('Cannot reach the server.')
    } finally {
      setLoading(false)
    }
  }

  // 3. What it shows.
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input label="Email" type="email" value={email} onChange={setEmail} />
      <Input label="Password" type="password" value={password} onChange={setPassword} />
      {error && <Alert type="warning" message={error} />}
      <Button variant="primary" type="submit" fullWidth disabled={loading}>
        {loading ? 'Logging in…' : 'Log in'}
      </Button>
    </form>
  )
}
