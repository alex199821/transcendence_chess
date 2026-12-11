import { useState } from 'react'
import { useTranslation } from 'react-i18next'

// For players who did not upload a picture (frontend/public/avatars/default.jpg).
export const DEFAULT_PICTURE = '/avatars/default.jpg'

// Box size and text size for each avatar size.
const sizes = {
  s: 'size-8 text-xs',
  m: 'size-12 text-base',
  l: 'size-24 text-3xl',
  head: 'size-12 text-base md:size-24 md:text-[32px]/9', // top of the Profile page: m on phones, l on PC
}

// Colour of the status dot.
const statuses = {
  online: 'bg-green-500',
  offline: 'bg-gray-300',
  'in-game': 'bg-blue-400',
}

export type Status = keyof typeof statuses

// The coloured square for a status. Always put a text label next to it too.
export function StatusDot({ status }: { status: Status }) {
  return <span aria-hidden className={`${statuses[status]} inline-block size-3 shrink-0 border-2 border-black`} />
}

type AvatarProps = {
  username: string
  src?: string // the player's avatar_url; missing = the default picture
  size: keyof typeof sizes
  status?: keyof typeof statuses
}

// "pixel_queen" -> "PQ", "rook-lover" -> "RL", "magnus" -> "MA"
function initials(username: string): string {
  const parts = username.split(/[_-]/).filter((part) => part !== '')
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : username.slice(0, 2)
  return letters.toUpperCase()
}

export function Avatar(props: AvatarProps) {
  const { t } = useTranslation()
  const src = props.src || DEFAULT_PICTURE
  const [broken, setBroken] = useState('') // the src that failed to load: show the initials instead

  return (
    <div className={`${sizes[props.size]} relative shrink-0 border-2 border-black bg-pink-300`}>
      {src !== broken ? (
        <img src={src} alt={props.username} onError={() => setBroken(src)} className="size-full object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center font-pixel font-semibold">
          {initials(props.username)}
        </span>
      )}
      {props.status && (
        <span
          title={t(`status.${props.status}`)}
          className={`${statuses[props.status]} absolute -right-1 -bottom-1 size-2.5 border-2 border-black`}
        />
      )}
    </div>
  )
}
