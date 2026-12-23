import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { signOut } from '../api/signOut'
import type { Refused, UserMe } from '../api/types'
import { useMe } from '../api/useMe'
import { Alert } from '../components/Alert'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Input } from '../components/Input'
import { PageHead } from '../components/PageHead'
import { Panel } from '../components/Panel'
import { useLocale } from '../i18n/useLocale'

const MAX_PICTURE_BYTES = 2 * 1024 * 1024 // the server refuses bigger pictures (413)

// What the Profile box tells the user after a button, as a translation key.
type Message =
  | { type: 'success'; key: 'saved' | 'uploaded' }
  | { type: 'warning'; key: 'errors.tooLarge' | 'errors.wrongType' | 'common:errors.generic' | 'common:errors.network' }

type NameError = '' | 'auth:errors.displayNameRule' | 'auth:errors.displayNameTaken'

// Same rule as the backend (DisplayName in backend/app/schemas.py).
const isValidName = (name: string) => /^[A-Za-z0-9_-]{3,20}$/.test(name)

// Is this really a PNG or JPG? Every PNG and JPG file starts with the same bytes; the name can lie.
// Same check as the backend (image_extension in backend/app/api/routes/users.py).
async function isPicture(file: File): Promise<boolean> {
  const start = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const startsWith = (bytes: number[]) => bytes.every((byte, i) => start[i] === byte)
  return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || startsWith([0xff, 0xd8, 0xff])
}

// ---------------------------------------------------------------------------
// My settings: picture and display name, then my account (email, since when, Log out).
// ---------------------------------------------------------------------------
export function SettingsPage() {
  const { t } = useTranslation(['settings', 'common', 'auth'])
  const locale = useLocale()
  const navigate = useNavigate()
  const loaded = useMe()
  const [updated, setUpdated] = useState<UserMe | null>(null) // what the server sent back after a change
  const me = updated ?? loaded
  const [name, setName] = useState<string | null>(null) // null = not edited yet: show my current name
  const [nameError, setNameError] = useState<NameError>('')
  const [message, setMessage] = useState<Message | null>(null)
  const [busy, setBusy] = useState(false) // true while saving or uploading
  const fileInput = useRef<HTMLInputElement>(null)

  if (!me) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1" />
        <Footer />
      </div>
    )
  }

  const shownName = name ?? me.display_name
  const nameChanged = shownName !== me.display_name

  // Send one change to the server; on success, show the user the server sent back.
  async function send(request: Promise<Response>, success: 'saved' | 'uploaded') {
    setBusy(true)
    setMessage(null)
    try {
      const response = await request
      if (response.ok) {
        const answer: UserMe | Refused = await response.json()
        if ('error' in answer) {
          setNameError('auth:errors.displayNameTaken') // the only thing the server says no to here
          return
        }
        setUpdated(answer)
        setName(null)
        setMessage({ type: 'success', key: success })
      } else if (response.status === 413) {
        setMessage({ type: 'warning', key: 'errors.tooLarge' })
      } else if (response.status === 415) {
        setMessage({ type: 'warning', key: 'errors.wrongType' })
      } else {
        setMessage({ type: 'warning', key: 'common:errors.generic' })
      }
    } catch {
      setMessage({ type: 'warning', key: 'common:errors.network' })
    } finally {
      setBusy(false)
    }
  }

  function saveName(event: FormEvent) {
    event.preventDefault()
    if (!isValidName(shownName)) {
      setNameError('auth:errors.displayNameRule')
      return
    }
    setNameError('')
    send(
      fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display_name: shownName }),
      }),
      'saved',
    )
  }

  async function uploadPicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // choosing the same file again should upload it again
    if (!file) return
    if (file.size > MAX_PICTURE_BYTES) {
      setMessage({ type: 'warning', key: 'errors.tooLarge' })
      return
    }
    // Check here first: the server answers 415, and Chrome prints that as an error in the console.
    // A file we can't read (e.g. deleted meanwhile) is no picture either.
    if (!(await isPicture(file).catch(() => false))) {
      setMessage({ type: 'warning', key: 'errors.wrongType' })
      return
    }
    const form = new FormData()
    form.append('file', file)
    send(fetch('/api/users/me/avatar', { method: 'POST', body: form }), 'uploaded')
  }

  async function logOut() {
    await signOut()
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me.display_name} picture={me.avatar_url} />

      <main className="flex w-full flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        <PageHead title={t('title')} subtitle={t('subtitle')} />

        <div className="flex w-full max-w-180 flex-col gap-6 md:gap-8">
          <Panel title={t('profile')} flush>
            <form onSubmit={saveName} className="flex flex-col gap-6 p-4 md:p-6">
              {message && <Alert type={message.type} message={t(message.key)} />}

              {/* Picture: the button opens the file picker, choosing a file uploads it. */}
              <div className="flex items-center gap-4 md:gap-6">
                <Avatar username={me.display_name} src={me.avatar_url} size="head" />
                <div className="flex min-w-0 flex-col items-start gap-2">
                  <Button variant="secondary" icon="plus" disabled={busy} onClick={() => fileInput.current?.click()}>
                    {t('upload')}
                  </Button>
                  <span className="font-pixel text-sm text-gray-600">{t('uploadHint')}</span>
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={uploadPicture}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="md:w-100">
                <Input
                  label={t('displayName')}
                  value={shownName}
                  onChange={(value) => {
                    setName(value)
                    setNameError('')
                  }}
                  hint={t('displayNameHint')}
                  error={nameError && t(nameError)}
                />
              </div>

              <div className="md:[&>button]:w-auto">
                <Button variant="primary" type="submit" fullWidth disabled={busy || !nameChanged}>
                  {t('save')}
                </Button>
              </div>
            </form>
          </Panel>

          <Panel title={t('account')} flush>
            <div className="flex flex-col items-start gap-6 p-4 md:p-6">
              <div className="w-full md:w-100">
                <Input label={t('email')} type="email" value={me.email} onChange={() => {}} hint={t('emailHint')} disabled />
              </div>
              <p className="text-gray-600">
                {t('memberSince', {
                  date: new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(me.created_at)),
                })}
              </p>
              <Button variant="secondary" icon="logout" onClick={logOut}>
                {t('common:nav.logout')}
              </Button>
            </div>
          </Panel>
        </div>
      </main>

      <Footer />
    </div>
  )
}
