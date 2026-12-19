import { useTranslation } from 'react-i18next'
import type { GameSummary, LiveGame, UserPublic } from '../api/types'
import { useLocale } from '../i18n/useLocale'
import { Avatar, StatusDot } from './Avatar'
import { Button } from './Button'
import type { IconName } from './icons'
import { ResultTag, type Result } from './ResultTag'

// One props shape per kind of row: TypeScript checks that `data` matches `type`.
type ListRowProps =
  | { type: 'friend'; data: UserPublic; onAction?: () => void }
  | { type: 'live-game'; data: LiveGame; onAction?: () => void }
  | { type: 'match'; data: GameSummary; myId: number }
  // A player with status and Elo, and one button (Remove, Cancel, Add friend, …).
  // Has its own side padding, so put it in a Panel with `flush`.
  | { type: 'person'; data: UserPublic; action?: RowAction }

export type RowAction = {
  label: string
  icon?: IconName
  variant?: 'primary' | 'secondary' // default: secondary
  onClick?: () => void
  disabled?: boolean // grey, e.g. "Friends" or "Request sent" on Find players
}

// "1-0" means white won. Turn it into a result for the player with id `myId`.
function resultFor(game: GameSummary, myId: number): Result {
  if (game.result === '1/2-1/2') return 'draw'
  const whiteWon = game.result === '1-0'
  const iAmWhite = game.white.id === myId
  return whiteWon === iAmWhite ? 'win' : 'loss'
}

export function ListRow(props: ListRowProps) {
  const { t } = useTranslation()
  const locale = useLocale()

  if (props.type === 'person') {
    const status = props.data.online ? 'online' : 'offline'
    return (
      <div className="flex flex-wrap items-center gap-3 border-b-2 border-black px-3 py-2 last:border-b-0">
        <Avatar username={props.data.display_name} src={props.data.avatar_url} size="s" />
        <div className="flex min-w-48 flex-1 flex-col gap-1 wrap-anywhere">
          <p className="font-pixel font-medium">{props.data.display_name}</p>
          <p className="flex items-center gap-1 font-pixel text-sm text-gray-600">
            <StatusDot status={status} />
            {t('player.statusElo', { status: t(`status.${status}`), elo: props.data.elo })}
          </p>
        </div>
        {props.action && (
          <Button
            variant={props.action.variant ?? 'secondary'}
            icon={props.action.icon}
            onClick={props.action.onClick}
            disabled={props.action.disabled}
          >
            {props.action.label}
          </Button>
        )}
      </div>
    )
  }

  if (props.type === 'match') {
    // Has its own side padding, so put it in a Panel with `flush`.
    return (
      <div className="flex items-center gap-3 border-b-2 border-black px-3 py-2 last:border-b-0">
        <span className="min-w-22 shrink-0 font-pixel text-sm whitespace-nowrap text-gray-600">
          {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(props.data.ended_at))}
        </span>
        <p className="min-w-0 flex-1 truncate font-pixel font-medium">
          {t('games.against', {
            name: props.data.white.id === props.myId ? props.data.black.display_name : props.data.white.display_name,
          })}
        </p>
        <ResultTag result={resultFor(props.data, props.myId)} />
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-3 border-b-2 border-black py-2">
      {props.type === 'friend' && (
        <>
          <Avatar username={props.data.display_name} src={props.data.avatar_url} size="s" status={props.data.online ? 'online' : 'offline'} />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <p className="font-pixel font-semibold">{props.data.display_name}</p>
            <p className="text-sm text-gray-600">{t(props.data.online ? 'status.online' : 'status.offline')}</p>
          </div>
          {props.onAction && (
            <Button variant="social" onClick={props.onAction}>
              {t('actions.challenge')}
            </Button>
          )}
        </>
      )}

      {props.type === 'live-game' && (
        <>
          <ResultTag result="live" />
          {/* min-w-36: when less room is left (phones), the Watch button goes on its own line. */}
          <div className="min-w-36 flex-1 wrap-anywhere">
            <p className="font-pixel font-semibold">
              {t('games.versus', { white: props.data.white.display_name, black: props.data.black.display_name })}
            </p>
            <p className="text-sm text-gray-600">
              {t('games.progress', { move: props.data.move_count, count: props.data.spectators })}
            </p>
          </div>
          {props.onAction && (
            <Button variant="secondary" icon="eye" onClick={props.onAction}>
              {t('actions.watch')}
            </Button>
          )}
        </>
      )}
    </div>
  )
}
