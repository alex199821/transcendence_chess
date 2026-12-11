import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameSummary, LiveGame, UserPublic } from '../api/types'
import { Alert } from '../components/Alert'
import { Avatar } from '../components/Avatar'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { ListRow } from '../components/ListRow'
import { PlayerCard } from '../components/PlayerCard'
import { ResultTag } from '../components/ResultTag'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { Panel } from '../components/Panel'

// Example data, shaped like what the backend sends.
const rook: UserPublic = { id: 1, display_name: 'rook_lover', avatar_url: '', elo: 1188, online: true }
const queen: UserPublic = { id: 2, display_name: 'pixel_queen', avatar_url: '', elo: 1240, online: false }
const liveGame: LiveGame = { id: 7, white: queen, black: rook, started_at: '2026-12-05T18:00:00Z', move_count: 14, spectators: 3 }
const pastGame: GameSummary = { id: 3, white: queen, black: rook, result: '1-0', termination: 'checkmate', ended_at: '2026-11-27T20:00:00Z' }

// Test page: every component in every state. Open it at /components.
export function ComponentsPage() {
  const { t } = useTranslation(['dev', 'common', 'auth'])
  const [backend, setBackend] = useState<string | null>(null) // null = still checking
  const [name, setName] = useState('')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setBackend(data.status))
      .catch(() => setBackend(''))
  }, [])

  // The status text comes from the server (e.g. "ok"), so it is shown as it is.
  const backendText = backend === null ? t('checking') : backend || t('notReachable')

  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <p className="mt-2">{t('backend', { status: backendText })}</p>
      <div className="mt-4 flex flex-wrap gap-4">
        <Button variant="primary" icon="search">{t('common:actions.findGame')}</Button>
        <Button variant="secondary" icon="eye">{t('common:actions.watch')}</Button>
        <Button variant="social">{t('common:actions.challenge')}</Button>
        <Button variant="danger" icon="flag">{t('common:actions.resign')}</Button>
        <Button variant="primary" disabled>{t('common:actions.findGame')}</Button>
      </div>
      <div className="mt-8 flex max-w-xl flex-col gap-4">
        <Input label={t('auth:fields.displayName')} value={name} onChange={setName} hint={t('auth:hints.displayName')} />
        <Input
          label={t('auth:fields.displayName')}
          value="pixel_queen"
          onChange={setName}
          error={t('auth:errors.displayNameRule')}
        />
        <Input label={t('auth:fields.displayName')} value="pixel_queen" onChange={setName} disabled />
        <Panel title={t('common:friends.online')}>
          <p>{t('noFriendsHint')}</p>
        </Panel>
        <Alert type="info" icon="draw" message={t('drawOffer')} onAccept={() => {}} onDecline={() => {}} />
        <Alert type="warning" icon="logout" message={t('opponentLeft', { seconds: 60 })} />
        <Alert type="success" icon="trophy" message={t('wonByCheckmate')} />
        <div className="flex items-end gap-4">
          <Avatar username="pixel_queen" size="s" status="online" />
          <Avatar username="pixel_queen" size="m" status="offline" />
          <Avatar username="pixel_queen" size="l" status="in-game" />
          <ResultTag result="win" />
          <ResultTag result="loss" />
          <ResultTag result="draw" />
          <ResultTag result="live" />
          <LanguageSwitcher />
        </div>
        <PlayerCard username="rook_lover" elo={1188} side="black" toMove />
        <PlayerCard username="pixel_queen" elo={1240} side="white" toMove={false} />
        <div>
          <ListRow type="friend" data={rook} onAction={() => {}} />
          <ListRow type="live-game" data={liveGame} onAction={() => {}} />
          <ListRow type="match" data={pastGame} myId={2} />
        </div>
      </div>
    </main>
  )
}
