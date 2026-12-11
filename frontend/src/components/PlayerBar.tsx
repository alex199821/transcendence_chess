import { useTranslation } from 'react-i18next'
import type { PieceColor } from '../chess/fen'
import { Avatar } from './Avatar'

type PlayerBarProps = {
  name: string
  elo?: number // missing = unknown, shows "Elo –"
  avatar?: string
  side: PieceColor // the black player's window is dark
}

// A player next to the board, in its own small window: picture, and the Elo above the name.
// The black player's window is dark gray with white text. Not black, so the black border
// stays visible.
export function PlayerBar(props: PlayerBarProps) {
  const { t } = useTranslation()
  const isBlack = props.side === 'black'

  return (
    <div
      // text-neutral-50, not text-white: in dark mode "white" becomes dark gray, but this window stays dark.
      className={`${isBlack ? 'bg-neutral-800 text-neutral-50' : 'bg-white'} flex items-center gap-3 border-3 border-black px-3 py-2`}
    >
      <Avatar username={props.name || '?'} src={props.avatar} size="m" />
      <div className="min-w-0">
        {/* A lighter green on the dark window, so it's still easy to read. */}
        <p className={`text-xs ${isBlack ? 'text-green-400' : 'text-green-700'}`}>
          {t('player.elo', { elo: props.elo ?? '–' })}
        </p>
        <p className="truncate font-pixel text-xl font-semibold">{props.name}</p>
      </div>
    </div>
  )
}
