import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { usePlayerStatus } from '../api/playerStatus'
import { connectionWith, sendFriendRequest } from '../api/friends'
import type { Achievement, FriendsOverview, GameSummary, UserPublic, UserStats } from '../api/types'
import { useMe } from '../api/useMe'
import { Alert } from '../components/Alert'
import { Avatar, StatusDot } from '../components/Avatar'
import { Button } from '../components/Button'
import { EloChart } from '../components/EloChart'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { icons } from '../components/icons'
import { ListRow } from '../components/ListRow'
import { Panel } from '../components/Panel'
import { RainbowText } from '../components/RainbowText'
import profileEn from '../i18n/locales/en/profile.json'
import { useLocale } from '../i18n/useLocale'

type PageError = '' | 'notFound' | 'common:errors.generic' | 'common:errors.reload' | 'common:errors.network'

const GAMES_PER_PAGE = 20 // the server sends the match history 20 games at a time

// GET a JSON list or object. Throws the translation key of the error to show.
async function getJson<T>(url: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw 'common:errors.network'
  }
  if (response.status === 404) throw 'notFound'
  if (!response.ok) throw 'common:errors.reload'
  return response.json()
}

// One player. We ask the player list for this id: if nobody has it, the answer is an empty list.
// GET /api/users/7 would answer 404, and Chrome prints every 404 as an error in the console.
async function getPlayer(id: number): Promise<UserPublic> {
  const found = await getJson<UserPublic[]>(`/api/users?id=${id}`)
  if (found.length === 0) throw 'notFound'
  return found[0]
}

// ---------------------------------------------------------------------------
// A player's page: who they are, their results, Elo over time, achievements and games.
// /profile = my own page, /profile/7 = the page of player 7.
// ---------------------------------------------------------------------------
export function ProfilePage() {
  // A new player = a fresh page, so the previous player is never shown while the next one loads.
  const params = useParams()
  return <Profile key={params.id ?? 'me'} />
}

function Profile() {
  const { t } = useTranslation(['profile', 'common', 'players'])
  const locale = useLocale()
  const me = useMe()
  const params = useParams()
  const userId = params.id ? Number(params.id) : me?.id
  const isMe = me !== null && userId === me.id
  const badId = userId !== undefined && !Number.isSafeInteger(userId) // e.g. /profile/abc

  const [user, setUser] = useState<UserPublic | null>(null) // null = loading
  const [stats, setStats] = useState<UserStats | null>(null)
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [games, setGames] = useState<GameSummary[]>([])
  const [hasOlderGames, setHasOlderGames] = useState(false)
  const [overview, setOverview] = useState<FriendsOverview | null>(null) // to know if we are friends
  const [error, setError] = useState<PageError>('') // a translation key, '' = no error
  const [busy, setBusy] = useState(false) // true while a button's request is running
  const [version, setVersion] = useState(0) // +1 = load my friends again
  usePlayerStatus((status) => setUser((u) => (u && u.id === status.user_id ? { ...u, online: status.online } : u)))

  // First the player. Only if they exist: everything else about them, at once.
  useEffect(() => {
    if (userId === undefined || badId) return // on /profile, wait for useMe()
    let active = true
    getPlayer(userId).then((user) => Promise.all([
      user,
      getJson<UserStats>(`/api/users/${userId}/stats`),
      getJson<Achievement[]>(`/api/users/${userId}/achievements`),
      getJson<GameSummary[]>(`/api/users/${userId}/games?page=1`),
    ])).then(
      ([user, stats, achievements, games]) => {
        if (!active) return
        setError('')
        setUser(user)
        setStats(stats)
        setAchievements(achievements)
        setGames(games)
        setHasOlderGames(games.length === GAMES_PER_PAGE)
      },
      (key: PageError) => active && setError(key),
    )
    return () => {
      active = false
    }
  }, [userId, badId])

  // My friends, for the Add friend button (not needed on my own page).
  useEffect(() => {
    if (me === null || params.id === undefined || Number(params.id) === me.id) return
    getJson<FriendsOverview>('/api/friends').then(setOverview, () => {}) // no button state is not worth an error
  }, [me, params.id, version])

  async function showOlderGames() {
    setBusy(true)
    try {
      const page = games.length / GAMES_PER_PAGE + 1
      const older = await getJson<GameSummary[]>(`/api/users/${userId}/games?page=${page}`)
      setGames([...games, ...older])
      setHasOlderGames(older.length === GAMES_PER_PAGE)
    } catch (key) {
      setError(key as PageError)
    } finally {
      setBusy(false)
    }
  }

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

  // My own connection may not be open yet when the profile loads, but I am here, so I am online.
  const status = isMe || user?.online ? 'online' : 'offline'
  const count = new Intl.NumberFormat(locale)

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      <main className="flex w-full flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        {badId && <Alert type="warning" message={t('notFound')} />}
        {error && <Alert type="warning" message={t(error)} />}

        {user && stats && (
          <>
            {/* Who: avatar, name, status, Elo and the friend button. */}
            <section className="flex flex-col gap-4 border-3 border-black bg-white p-4 md:flex-row md:items-center md:gap-6 md:p-8">
              <div className="flex min-w-0 flex-1 items-center gap-4 md:gap-6">
                <Avatar username={user.display_name} src={user.avatar_url} size="head" status={status} />
                <div className="flex min-w-0 flex-col gap-2">
                  <h1 className="truncate font-heading text-2xl/8 md:text-[40px]/12"><RainbowText text={user.display_name} /></h1>
                  <p className="flex items-center gap-2 font-pixel font-medium text-gray-600">
                    <StatusDot status={status} />
                    {t(`common:status.${status}`)}
                  </p>
                </div>
              </div>

              <p className="flex items-baseline gap-2 font-pixel md:flex-col md:items-end md:gap-0">
                <span className="text-[32px]/9 font-bold">{user.elo}</span>
                <span className="font-medium text-gray-600">{t('elo')}</span>
              </p>

              {!isMe && <div>{friendButton(user)}</div>}
            </section>

            {/* Results */}
            <div className="grid grid-cols-3 gap-3 md:gap-8">
              {(['wins', 'losses', 'draws'] as const).map((name) => (
                <div key={name} className="flex flex-col gap-1 border-3 border-black bg-white px-3 py-3 md:px-6 md:py-5">
                  <span className="font-pixel text-sm font-medium break-words hyphens-auto text-gray-600 md:text-base">{t(`stats.${name}`)}</span>
                  <span className="font-pixel text-[32px]/9 font-bold">{count.format(stats[name])}</span>
                </div>
              ))}
            </div>

            {/* Phone and tablet: one column. PC: the chart, and the achievements on the right. */}
            <div className="flex flex-col gap-6 md:gap-8 lg:flex-row">
              <div className="min-w-0 lg:flex-1">
                <Panel title={t('eloOverTime')} fill>
                  <EloChart history={stats.rating_history} />
                </Panel>
              </div>
              <div className="lg:w-120">
                <Panel title={t('achievements')} flush fill>
                  {achievements.map((achievement) => (
                    <AchievementRow key={achievement.code} achievement={achievement} />
                  ))}
                </Panel>
              </div>
            </div>

            <Panel title={t('matchHistory')} flush>
              {games.length === 0 && <p className="p-4">{t('noGames')}</p>}
              {games.map((game) => (
                <ListRow key={game.id} type="match" data={game} myId={user.id} />
              ))}
              {hasOlderGames && (
                <div className="p-4 md:[&>button]:w-auto">
                  <Button variant="secondary" fullWidth disabled={busy} onClick={showOlderGames}>
                    {t('showOlder')}
                  </Button>
                </div>
              )}
            </Panel>
          </>
        )}
      </main>

      <Footer />
    </div>
  )

  // The button next to someone else's Elo, from how we are connected.
  function friendButton(player: UserPublic) {
    switch (connectionWith(overview, player.id)) {
      case 'friend':
        return <Button variant="secondary" icon="check" fullWidth disabled>{t('players:isFriend')}</Button>
      case 'sent':
        return <Button variant="secondary" fullWidth disabled>{t('players:requestSent')}</Button>
      case 'received':
        return <Button variant="secondary" fullWidth disabled>{t('players:requestReceived')}</Button>
    }
    return (
      <Button variant="primary" icon="plus" fullWidth disabled={busy || !overview} onClick={() => addFriend(player)}>
        {t('players:addFriend')}
      </Button>
    )
  }
}

type BadgeCode = keyof typeof profileEn.badges
const isKnownBadge = (code: string): code is BadgeCode => code in profileEn.badges

// One achievement: yellow badge and the date when unlocked, grey badge and "Locked" when not.
function AchievementRow({ achievement }: { achievement: Achievement }) {
  const { t } = useTranslation('profile')
  const locale = useLocale()
  const unlocked = achievement.unlocked_at !== null
  const TrophyIcon = icons.trophy
  // The server sends English; use our translation when we know the achievement.
  const code = achievement.code
  const name = isKnownBadge(code) ? t(`badges.${code}.name`) : achievement.name
  const description = isKnownBadge(code) ? t(`badges.${code}.description`) : achievement.description

  return (
    <div className="flex min-h-18 items-center gap-3 border-b-2 border-black px-4 py-3 last:border-b-0">
      <span
        className={`${unlocked ? 'border-black bg-yellow-400' : 'border-gray-600 bg-gray-300 text-gray-600'} flex size-12 shrink-0 items-center justify-center border-3`}
      >
        <TrophyIcon />
      </span>
      <div className={`${unlocked ? '' : 'text-gray-600'} flex min-w-0 flex-1 flex-col gap-1`}>
        <p className="font-pixel font-medium">{name}</p>
        <p className={`${unlocked ? 'text-gray-600' : ''} text-sm`}>{description}</p>
      </div>
      <span className="shrink-0 font-pixel text-sm text-gray-600">
        {achievement.unlocked_at
          ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(achievement.unlocked_at))
          : t('locked')}
      </span>
    </div>
  )
}
