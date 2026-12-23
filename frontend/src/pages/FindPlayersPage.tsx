import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayerStatus, withStatus } from '../api/playerStatus'
import { connectionWith, sendFriendRequest } from '../api/friends'
import type { FriendsOverview, UserPublic } from '../api/types'
import { useMe } from '../api/useMe'
import { Alert } from '../components/Alert'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { Input } from '../components/Input'
import { ListRow, type RowAction } from '../components/ListRow'
import { PageHead } from '../components/PageHead'
import { Panel } from '../components/Panel'

type PageError = '' | 'common:errors.generic' | 'common:errors.reload' | 'common:errors.network'

// ---------------------------------------------------------------------------
// The whole page: search field, then the players found, each with a friend button.
// ---------------------------------------------------------------------------
export function FindPlayersPage() {
  const { t } = useTranslation(['players', 'common'])
  const me = useMe()
  const [search, setSearch] = useState('')
  const [players, setPlayers] = useState<UserPublic[] | null>(null) // null = loading
  const [overview, setOverview] = useState<FriendsOverview | null>(null) // who is already a friend
  const [error, setError] = useState<PageError>('') // a translation key, '' = no error
  const [busy, setBusy] = useState(false) // true while "Add friend" is being sent
  const [version, setVersion] = useState(0) // +1 = load the friends again
  usePlayerStatus((status) => setPlayers((list) => list && withStatus(list, status)))

  // Search as you type: wait until the user stops typing for a moment, then ask the server.
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      try {
        // Display names have at most 20 characters, and the server refuses longer searches.
        const query = search.trim().slice(0, 20)
        // No name can contain other characters, so nobody fits. The server would answer 422,
        // and Chrome prints every such answer as an error in the console.
        if (!/^[A-Za-z0-9_-]*$/.test(query)) {
          setError('')
          setPlayers([])
          return
        }
        const response = await fetch(`/api/users?search=${encodeURIComponent(query)}`)
        if (!active) return
        if (!response.ok) {
          setError('common:errors.reload')
          return
        }
        setError('') // this search worked: an older error message is out of date
        setPlayers(await response.json())
      } catch {
        if (active) setError('common:errors.network')
      }
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [search])

  // My friends and open requests, to show the right button for each player.
  useEffect(() => {
    async function load() {
      try {
        const response = await fetch('/api/friends')
        if (response.ok) setOverview(await response.json())
      } catch {
        // the search above already shows "Cannot reach the server."
      }
    }
    load()
  }, [version])

  async function addFriend(player: UserPublic) {
    setError('')
    setBusy(true)
    try {
      if (!(await sendFriendRequest(player.id))) setError('common:errors.generic')
      setVersion((v) => v + 1)
    } catch {
      setError('common:errors.network')
    } finally {
      setBusy(false)
    }
  }

  // The button of one player, from how we are connected.
  function actionFor(player: UserPublic): RowAction {
    switch (connectionWith(overview, player.id)) {
      case 'friend':
        return { label: t('isFriend'), icon: 'check', disabled: true }
      case 'sent':
        return { label: t('requestSent'), disabled: true }
      case 'received':
        return { label: t('requestReceived'), disabled: true } // answer it on the Friends page
    }
    return { label: t('addFriend'), icon: 'plus', variant: 'primary', disabled: busy, onClick: () => addFriend(player) }
  }

  const found = players?.filter((player) => player.id !== me?.id) ?? null // never list myself

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      <main className="flex w-full flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        <PageHead title={t('title')} subtitle={t('subtitle')} />

        <div className="w-full max-w-140">
          <Input label={t('searchLabel')} value={search} onChange={setSearch} hint={t('searchHint')} />
        </div>

        {error && <Alert type="warning" message={t(error)} />}

        {found && (
          <Panel title={t('found', { count: found.length })} flush>
            {found.length === 0 && <p className="p-4">{t('noneFound')}</p>}
            {found.map((player) => (
              <ListRow key={player.id} type="person" data={player} action={actionFor(player)} />
            ))}
          </Panel>
        )}
      </main>

      <Footer />
    </div>
  )
}
