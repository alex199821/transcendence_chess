import { useTranslation } from 'react-i18next'
import type { GameSummary, LiveGame, UserPublic } from '../api/types'
import { useLocale } from '../i18n/useLocale'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { ResultTag, type Result } from './ResultTag'

// One props shape per kind of row: TypeScript checks that `data` matches `type`.
type ListRowProps =
  | { type: 'friend'; data: UserPublic; onAction?: () => void }
  | { type: 'live-game'; data: LiveGame; onAction?: () => void }
  | { type: 'match'; data: GameSummary; myId: number }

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

  return (
    <div className="flex items-center gap-3 border-b-2 border-black py-2">
      {props.type === 'friend' && (
        <>
          <Avatar username={props.data.display_name} size="s" status={props.data.online ? 'online' : 'offline'} />
          <div className="flex-1">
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
          <div className="flex-1">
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

      {props.type === 'match' && (
        <>
          <span className="text-sm text-gray-600">
            {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(props.data.ended_at))}
          </span>
          <p className="flex-1 font-pixel font-semibold">
            {t('games.against', {
              name: props.data.white.id === props.myId ? props.data.black.display_name : props.data.white.display_name,
            })}
          </p>
          <ResultTag result={resultFor(props.data, props.myId)} />
        </>
      )}
    </div>
  )
}
