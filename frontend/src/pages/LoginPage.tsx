import { useState, type FormEvent } from 'react'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Input } from '../components/Input'
import { useNavigate } from 'react-router'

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
        {/*
          PLACEHOLDER for the teammate who owns Board.tsx:
          Replace this box with the Board component, playing a chess game by itself
          as decoration (no clicks). Simple version first: the start position, e.g.
          <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" orientation="white" />.
          Later: a random or famous game, one move every ~1.5 s (a list of FENs and
          a timer in useEffect), starting again at the end.
          Keep the size (size-80 = 320 x 320 px) and keep it hidden on phones.
        */}
        <div className="hidden size-80 items-center justify-center border-3 border-dashed border-gray-600 p-4 text-center text-gray-600 md:flex">
          Chessboard animation coming soon (teammate's Board component)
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
              {tab === 'login' ? <LoginForm /> : <RegisterForm />}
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
  const navigate = useNavigate() // lets us switch to another page from code

  // 2. What happens when the form is sent (Enter key or the Log in button).
  async function handleSubmit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (response.ok) {
        // Logged in: the server has set a cookie. Go to the Lobby page.
        navigate('/lobby')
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

// ---------------------------------------------------------------------------
// The register form. Same structure as LoginForm, plus checks before sending.
// ---------------------------------------------------------------------------

// The same rules as the backend (backend/app/schemas.py), so we can warn early.
function checkDisplayName(name: string): string {
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) return 'Use 3–20 letters, digits, _ or -'
  return '' // '' = OK
}

function checkPassword(password: string): string {
  if (password.length < 8) return 'At least 8 characters.'
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Use at least one letter and one digit.'
  return ''
}

function RegisterForm() {
  // 1. The form's memory: one value per field, one error per field.
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({ email: '', displayName: '', password: '', form: '' })
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  // 2. What happens when the form is sent.
  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    // Check the fields first. If something is wrong, show it and don't send.
    const found = { email: '', displayName: checkDisplayName(displayName), password: checkPassword(password), form: '' }
    setErrors(found)
    if (found.displayName || found.password) return

    setLoading(true)
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, display_name: displayName, password }),
      })
      if (response.ok) {
        // Registered and logged in (the server sets the cookie). Go to the Lobby.
        navigate('/lobby')
      } else if (response.status === 409) {
        // 409 = taken. The backend says which: {"detail": "email_taken"} or "display_name_taken".
        const body = await response.json()
        if (body.detail === 'email_taken') setErrors({ ...found, email: 'This email already has an account.' })
        else setErrors({ ...found, displayName: 'This name is taken. Try another one.' })
      } else if (response.status === 422) {
        setErrors({ ...found, email: 'This does not look like an email address.' })
      } else {
        setErrors({ ...found, form: 'Something went wrong. Please try again.' })
      }
    } catch {
      setErrors({ ...found, form: 'Cannot reach the server.' })
    } finally {
      setLoading(false)
    }
  }

  // 3. What it shows. Each field shows its own error under it.
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input label="Email" type="email" value={email} onChange={setEmail} error={errors.email} />
      <Input
        label="Display name"
        value={displayName}
        onChange={setDisplayName}
        hint="3–20 characters: letters, digits, _ or -"
        error={errors.displayName}
      />
      <Input
        label="Password"
        type="password"
        value={password}
        onChange={setPassword}
        hint="At least 8 characters, with a letter and a digit."
        error={errors.password}
      />
      {errors.form && <Alert type="warning" message={errors.form} />}
      <Button variant="primary" type="submit" fullWidth disabled={loading}>
        {loading ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  )
}
