import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Input } from '../components/Input'
import { useNavigate } from 'react-router'
import { setLoggedInFlag } from '../api/loggedInFlag'
import Board from '../components/Board'
import { START_FEN, movePiece } from '../chess/fen'

// ---------------------------------------------------------------------------
// The whole page: header, board, the box with the tabs, footer.
// ---------------------------------------------------------------------------
export function LoginPage() {
  const { t } = useTranslation('auth')
  // Which tab is open: the Log in form or the Register form.
  const [tab, setTab] = useState<'login' | 'register'>('login')
  // The board's position. One can move both colors here just for fun :D
  const [fen, setFen] = useState(START_FEN)

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex flex-1 items-start justify-center gap-16 px-4 py-8 md:items-center">
        <div className="hidden w-80 md:block">
          <Board fen={fen} myColor="both" onMove={(uci) => setFen(movePiece(fen, uci))} />
        </div>
        <div className="flex w-full max-w-sm flex-col gap-4">
          <h1 className="font-heading text-3xl">{t('title')}</h1>
          <p className="text-sm">
            {t('intro')}
          </p>

          <section className="border-3 border-black bg-white">
            <div className="flex gap-1 p-2">
              <button
                type="button"
                onClick={() => setTab('login')}
                className={`${tab === 'login' ? 'bg-black text-white' : ''} px-2 py-1 font-pixel text-sm`}
              >
                {t('tabs.login')}
              </button>
              <button
                type="button"
                onClick={() => setTab('register')}
                className={`${tab === 'register' ? 'bg-black text-white' : ''} px-2 py-1 font-pixel text-sm`}
              >
                {t('tabs.register')}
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

// Errors are kept as translation keys, not as text, so a shown error changes
// language too when the user switches language.
type FormError = '' | 'errors.wrongCredentials' | 'common:errors.generic' | 'common:errors.network'

function LoginForm() {
  const { t } = useTranslation(['auth', 'common'])
  // 1. The form's memory.
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<FormError>('') // '' = no error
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
        setLoggedInFlag(true)
        navigate('/lobby')
      } else if (response.status === 401) {
        setError('errors.wrongCredentials')
      } else {
        setError('common:errors.generic')
      }
    } catch {
      setError('common:errors.network')
    } finally {
      setLoading(false)
    }
  }

  // 3. What it shows.
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input label={t('fields.email')} type="email" autoComplete="email" value={email} onChange={setEmail} />
      <Input
        label={t('fields.password')}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      {error && <Alert type="warning" message={t(error)} />}
      <Button variant="primary" type="submit" fullWidth disabled={loading}>
        {loading ? t('submit.loggingIn') : t('submit.login')}
      </Button>
    </form>
  )
}

// ---------------------------------------------------------------------------
// The register form. Same structure as LoginForm, plus checks before sending.
// ---------------------------------------------------------------------------

// The same rules as the backend (backend/app/schemas.py), so we can warn early.
// They return a translation key ('' = OK).
function checkDisplayName(name: string): '' | 'errors.displayNameRule' {
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) return 'errors.displayNameRule'
  return ''
}

function checkPassword(password: string): '' | 'errors.passwordTooShort' | 'errors.passwordLetterAndDigit' {
  if (password.length < 8) return 'errors.passwordTooShort'
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'errors.passwordLetterAndDigit'
  return ''
}

// One translation key per field ('' = no error).
type RegisterErrors = {
  email: '' | 'errors.emailTaken' | 'errors.invalidEmail'
  displayName: ReturnType<typeof checkDisplayName> | 'errors.displayNameTaken'
  password: ReturnType<typeof checkPassword>
  form: '' | 'common:errors.generic' | 'common:errors.network'
}

function RegisterForm() {
  const { t } = useTranslation(['auth', 'common'])
  // 1. The form's memory: one value per field, one error per field.
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<RegisterErrors>({ email: '', displayName: '', password: '', form: '' })
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  // 2. What happens when the form is sent.
  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    // Check the fields first. If something is wrong, show it and don't send.
    const found: RegisterErrors = {
      email: '',
      displayName: checkDisplayName(displayName),
      password: checkPassword(password),
      form: '',
    }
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
        setLoggedInFlag(true)
        navigate('/lobby')
      } else if (response.status === 409) {
        // 409 = taken. The backend says which: {"detail": "email_taken"} or "display_name_taken".
        const body = await response.json()
        if (body.detail === 'email_taken') setErrors({ ...found, email: 'errors.emailTaken' })
        else setErrors({ ...found, displayName: 'errors.displayNameTaken' })
      } else if (response.status === 422) {
        setErrors({ ...found, email: 'errors.invalidEmail' })
      } else {
        setErrors({ ...found, form: 'common:errors.generic' })
      }
    } catch {
      setErrors({ ...found, form: 'common:errors.network' })
    } finally {
      setLoading(false)
    }
  }

  // 3. What it shows. Each field shows its own error under it.
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input
        label={t('fields.email')}
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
        error={errors.email && t(errors.email)}
      />
      <Input
        label={t('fields.displayName')}
        autoComplete="username"
        value={displayName}
        onChange={setDisplayName}
        hint={t('hints.displayName')}
        error={errors.displayName && t(errors.displayName)}
      />
      <Input
        label={t('fields.password')}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={setPassword}
        hint={t('hints.password')}
        error={errors.password && t(errors.password)}
      />
      {errors.form && <Alert type="warning" message={t(errors.form)} />}
      <Button variant="primary" type="submit" fullWidth disabled={loading}>
        {loading ? t('submit.registering') : t('submit.register')}
      </Button>
    </form>
  )
}
