import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { LeaderboardEntry } from '../api/types'
import { useMe } from '../api/useMe'
import { Alert } from '../components/Alert'
import { Avatar } from '../components/Avatar'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { PageHead } from '../components/PageHead'
import { Panel } from '../components/Panel'
import { icons } from '../components/icons'

// Widths of the number columns, shared by the column names and the rows so they line up.
const RANK = 'w-8 shrink-0 lg:w-18'
const ELO = 'w-16 shrink-0 text-right lg:w-30'
const STAT = 'hidden w-28 shrink-0 text-right lg:block' // wins, losses, draws: PC only (no room on tablets)

// ---------------------------------------------------------------------------
// The whole page: header, title, the ranking table, footer.
// ---------------------------------------------------------------------------
export function LeaderboardPage() {
  const { t } = useTranslation(['leaderboard', 'common'])
  const me = useMe()
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null) // null = loading
  // A translation key, so the message follows the language ('' = no error).
  const [error, setError] = useState<'' | 'common:errors.reload' | 'common:errors.network'>('')

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch('/api/leaderboard')
        if (!response.ok) {
          setError('common:errors.reload')
          return
        }
        setEntries(await response.json())
      } catch {
        setError('common:errors.network')
      }
    }
    load()
  }, [])

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      <main className="flex w-full flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        <PageHead title={t('title')} subtitle={t('subtitle')} />

        {error && <Alert type="warning" message={t(error)} />}

        {entries && (
          <Panel title={t('top', { count: entries.length })} flush>
            {entries.length === 0 ? (
              <p className="p-4">{t('empty')}</p>
            ) : (
              // table-fixed: never wider than the page, so long names are cut off with "…".
              <table className="w-full table-fixed font-pixel">
                <thead>
                  <tr className="flex items-center gap-4 border-b-2 border-black px-4 py-2.5 text-sm text-gray-600">
                    <th className={`${RANK} text-left font-normal`}>
                      <span className="lg:hidden">#</span>
                      <span className="hidden lg:inline">{t('columns.rank')}</span>
                    </th>
                    <th className="flex-1 text-left font-normal">{t('columns.player')}</th>
                    <th className={`${ELO} font-normal`}>{t('columns.elo')}</th>
                    <th className={`${STAT} font-normal`}>{t('columns.wins')}</th>
                    <th className={`${STAT} font-normal`}>{t('columns.losses')}</th>
                    <th className={`${STAT} font-normal`}>{t('columns.draws')}</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <Row key={entry.user.id} entry={entry} isMe={entry.user.id === me?.id} />
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        )}
      </main>

      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------------------
// One player. My own row is yellow. On phones and tablets the wins/losses/draws move under the name.
// ---------------------------------------------------------------------------
function Row({ entry, isMe }: { entry: LeaderboardEntry; isMe: boolean }) {
  const { t } = useTranslation('leaderboard')
  const Trophy = icons.trophy
  const record = [
    t('record.wins', { count: entry.wins }),
    t('record.losses', { count: entry.losses }),
    t('record.draws', { count: entry.draws }),
  ].join(', ')

  return (
    <tr
      className={`${isMe ? 'bg-yellow-100' : ''} flex items-center gap-4 border-b-2 border-black px-4 py-3 last:border-b-0`}
    >
      <td className={`${RANK} flex items-center gap-2 text-xl/7 font-semibold`}>
        {entry.rank}
        {entry.rank === 1 && <Trophy className="hidden lg:block" aria-hidden />}
      </td>
      <td className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar username={entry.user.display_name} src={entry.user.avatar_url} size="s" />
        <div className="min-w-0">
          <p className="flex items-baseline gap-2">
            <span className="truncate font-medium">{entry.user.display_name}</span>
            {isMe && <span className="text-sm text-gray-600">{t('you')}</span>}
          </p>
          <p className="text-xs text-gray-600 lg:hidden">{record}</p>
        </div>
      </td>
      <td className={`${ELO} font-medium`}>{entry.user.elo}</td>
      <td className={`${STAT} font-medium`}>{entry.wins}</td>
      <td className={`${STAT} font-medium`}>{entry.losses}</td>
      <td className={`${STAT} font-medium`}>{entry.draws}</td>
    </tr>
  )
}
