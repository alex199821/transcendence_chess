import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Input } from '../components/Input'
import { RainbowText } from '../components/RainbowText'
import { Navigate, useNavigate } from 'react-router'
import Board from '../components/Board'
import { START_FEN, movePiece } from '../chess/fen'
import { setLoggedInFlag } from '../api/loggedInFlag'
import type { Refused, UserMe } from '../api/types'
import { useMe } from '../api/useMe'

export function LoginPage() {
  const { t } = useTranslation('auth')
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [fen, setFen] = useState(START_FEN)
  // Already logged in: nothing to do here, go to the lobby.
  const me = useMe({ optional: true })

  if (me) return <Navigate to="/lobby" replace />

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex flex-1 items-start justify-center gap-16 px-4 py-8 md:items-center">
        <div className="hidden w-80 md:block">
          <Board fen={fen} myColor="both" onMove={(uci) => setFen(movePiece(fen, uci))} ruleless />
        </div>
        <div className="flex w-full max-w-sm flex-col gap-4">
          <h1 className="font-heading text-3xl"><RainbowText text={t('title')} /></h1>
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
              {tab === 'login' ? <LoginForm /> : <RegisterForm />}
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------------------
// The checks before we send anything. Same rules as the backend (backend/app/schemas.py), so
// a mistake is shown right away at its field and the server is not asked for nothing.
// Each one returns '' (fine) or the text to show.
// ---------------------------------------------------------------------------

// An email is name@domain. Both are words with single dots between them, and the domain has at
// least one dot: "max.muster" and "mail.example.com".
const EMAIL_NAME = /^[\p{L}\d_!#$%&'*+/=?^`{|}~-]+(\.[\p{L}\d_!#$%&'*+/=?^`{|}~-]+)*$/u
const EMAIL_DOMAIN = /^([\p{L}\d]([\p{L}\d-]{0,61}[\p{L}\d])?\.)+([\p{L}\d][\p{L}\d-]{0,61})?\p{L}$/u
// Endings that no real address has. The backend refuses them too.
const FAKE_ENDING = /\.(test|local|localhost|invalid|onion|arpa)$/i
// "--" as 3rd and 4th character ("xn--mnchen-3ya.de") is the computer form of a name with special
// letters. Most made-up ones are invalid, and people type "münchen.de" anyway.
const COMPUTER_FORM = /(^|\.)[^.]{2}--/

function checkEmail(email: string): '' | 'errors.emailMissing' | 'errors.invalidEmail' {
  if (email === '') return 'errors.emailMissing'
  const [name, domain = '', ...rest] = email.split('@')
  const valid =
    rest.length === 0 && // only one @
    email.length <= 254 &&
    EMAIL_NAME.test(name) &&
    EMAIL_DOMAIN.test(domain) &&
    !FAKE_ENDING.test(domain) &&
    !COMPUTER_FORM.test(domain)
  return valid ? '' : 'errors.invalidEmail'
}

function checkDisplayName(name: string): '' | 'errors.displayNameRule' {
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) return 'errors.displayNameRule'
  return ''
}

// Counts characters like the backend does. (.length counts an emoji as 2.)
const countCharacters = (text: string) => [...text].length

// A new password (Register).
function checkPassword(
  password: string,
): '' | 'errors.passwordTooShort' | 'errors.passwordTooLong' | 'errors.passwordLetterAndDigit' {
  if (countCharacters(password) < 8) return 'errors.passwordTooShort'
  if (countCharacters(password) > 128) return 'errors.passwordTooLong'
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'errors.passwordLetterAndDigit'
  return ''
}

// The password of an existing account (Log in): whether it's the right one, only the server knows.
function checkOldPassword(password: string): '' | 'errors.passwordMissing' | 'errors.passwordTooLong' {
  if (password === '') return 'errors.passwordMissing'
  if (countCharacters(password) > 128) return 'errors.passwordTooLong'
  return ''
}

type LoginErrors = {
  email: ReturnType<typeof checkEmail>
  password: ReturnType<typeof checkOldPassword>
  form: '' | 'errors.wrongCredentials' | 'common:errors.generic' | 'common:errors.network'
}

function LoginForm() {
  const { t } = useTranslation(['auth', 'common'])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginErrors>({ email: '', password: '', form: '' })
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const found: LoginErrors = { email: checkEmail(email), password: checkOldPassword(password), form: '' }
    setErrors(found)
    if (found.email || found.password) return

    setLoading(true)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (response.ok) {
        const answer: UserMe | Refused = await response.json()
        if ('error' in answer) {
          setErrors({ ...found, form: 'errors.wrongCredentials' })
          return
        }
        setLoggedInFlag(true)
        navigate('/lobby')
      } else if (response.status === 422) {
        setErrors({ ...found, email: 'errors.invalidEmail' }) // a rare address only the server refuses
      } else {
        setErrors({ ...found, form: 'common:errors.generic' })
      }
    } catch {
      setErrors({ ...found, form: 'common:errors.network' })
    } finally {
      setLoading(false)
    }
  }

  return (
    // noValidate: we show our own messages. The browser's are in its language, not the site's.
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <Input
        label={t('fields.email')}
        type="email"
        autoComplete="email"
        value={email}
        onChange={setEmail}
        error={errors.email && t(errors.email)}
      />
      <Input
        label={t('fields.password')}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        error={errors.password && t(errors.password)}
      />
      {errors.form && <Alert type="warning" message={t(errors.form)} />}
      <Button variant="primary" type="submit" fullWidth disabled={loading}>
        {loading ? t('submit.loggingIn') : t('submit.login')}
      </Button>
    </form>
  )
}

type RegisterErrors = {
  email: ReturnType<typeof checkEmail> | 'errors.emailTaken'
  displayName: ReturnType<typeof checkDisplayName> | 'errors.displayNameTaken'
  password: ReturnType<typeof checkPassword>
  form: '' | 'common:errors.generic' | 'common:errors.network'
}

function RegisterForm() {
  const { t } = useTranslation(['auth', 'common'])
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<RegisterErrors>({ email: '', displayName: '', password: '', form: '' })
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const found: RegisterErrors = {
      email: checkEmail(email),
      displayName: checkDisplayName(displayName),
      password: checkPassword(password),
      form: '',
    }
    setErrors(found)
    if (found.email || found.displayName || found.password) return

    setLoading(true)
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, display_name: displayName, password }),
      })
      if (response.ok) {
        const answer: UserMe | Refused = await response.json()
        if ('error' in answer) {
          if (answer.error === 'email_taken') setErrors({ ...found, email: 'errors.emailTaken' })
          else setErrors({ ...found, displayName: 'errors.displayNameTaken' })
          return
        }
        setLoggedInFlag(true)
        navigate('/lobby')
      } else if (response.status === 422) {
        setErrors({ ...found, email: 'errors.invalidEmail' }) // a rare address only the server refuses
      } else {
        setErrors({ ...found, form: 'common:errors.generic' })
      }
    } catch {
      setErrors({ ...found, form: 'common:errors.network' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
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
