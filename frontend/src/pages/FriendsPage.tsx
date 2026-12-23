import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayerStatus, withStatus } from '../api/playerStatus'
import type { FriendsOverview, Refused, UserPublic } from '../api/types'
import { useMe } from '../api/useMe'
import { Alert } from '../components/Alert'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { ListRow } from '../components/ListRow'
import { PageHead } from '../components/PageHead'
import { Panel } from '../components/Panel'

type FormError = '' | 'common:errors.generic' | 'common:errors.reload' | 'common:errors.network'

// ---------------------------------------------------------------------------
// The whole page: requests sent to me, my friends, and the requests I sent.
// ---------------------------------------------------------------------------
export function FriendsPage() {
  const { t } = useTranslation(['friends', 'common'])
  const me = useMe()
  const [overview, setOverview] = useState<FriendsOverview | null>(null) // null = loading
  const [error, setError] = useState<FormError>('') // a translation key, '' = no error
  const [busy, setBusy] = useState(false) // true while a button's request is running
  const [version, setVersion] = useState(0) // +1 = load the lists again
  usePlayerStatus((status) => setOverview((o) => o && { ...o, friends: withStatus(o.friends, status) }))

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch('/api/friends')
        if (!response.ok) {
          setError('common:errors.reload')
          return
        }
        setOverview(await response.json())
      } catch {
        setError('common:errors.network')
      }
    }
    load()
  }, [version])

  // Every button does the same: send one request, then load the lists again.
  async function act(method: 'POST' | 'DELETE', url: string) {
    setError('')
    setBusy(true)
    try {
      const response = await fetch(url, { method })
      // 204 = done, nothing to read. 200 = read it: the server may say no, e.g. when the other
      // player cancelled the request meanwhile.
      const answer: UserPublic | Refused | null = response.status === 200 ? await response.json() : null
      if (!response.ok || (answer !== null && 'error' in answer)) setError('common:errors.generic')
      setVersion((v) => v + 1)
    } catch {
      setError('common:errors.network')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      <main className="flex w-full flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        <PageHead title={t('title')} subtitle={t('subtitle')} />

        {error && <Alert type="warning" message={t(error)} />}

        {overview && overview.incoming.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-pixel text-xl/7 font-semibold">{t('incoming')}</h2>
            {overview.incoming.map((request) => (
              <Alert
                key={request.id}
                type="info"
                icon="friends"
                message={t('wantsToBeFriends', { name: request.from_user.display_name })}
                onAccept={busy ? undefined : () => act('POST', `/api/friends/requests/${request.id}/accept`)}
                onDecline={busy ? undefined : () => act('DELETE', `/api/friends/requests/${request.id}`)}
              />
            ))}
          </section>
        )}

        {overview && (
          // Phone: one column. PC: my friends, and the sent requests on the right.
          <div className="flex flex-col items-start gap-6 md:flex-row md:gap-8">
            <div className="w-full md:flex-1">
              <Panel title={t('count', { count: overview.friends.length })} flush>
                {overview.friends.length === 0 && <p className="p-4">{t('none')}</p>}
                {overview.friends.map((friend) => (
                  <ListRow
                    key={friend.id}
                    type="person"
                    data={friend}
                    action={{
                      label: t('remove'),
                      icon: 'close',
                      disabled: busy,
                      onClick: () => act('DELETE', `/api/friends/${friend.id}`),
                    }}
                  />
                ))}
              </Panel>
            </div>

            {overview.outgoing.length > 0 && (
              <div className="w-full md:w-120">
                <Panel title={t('outgoing')} flush>
                  {overview.outgoing.map((request) => (
                    <ListRow
                      key={request.id}
                      type="person"
                      data={request.to_user}
                      action={{
                        label: t('common:actions.cancel'),
                        disabled: busy,
                        onClick: () => act('DELETE', `/api/friends/requests/${request.id}`),
                      }}
                    />
                  ))}
                </Panel>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
