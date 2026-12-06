import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { pieceImage } from '../chess/pieceImages'
import { Avatar } from './Avatar'
import { LanguageSwitcher } from './LanguageSwitcher'

// The tabs of the logged-in pages. Only /lobby exists so far; the other pages come later.
// `label` is a translation key (src/i18n/locales/*/common.json).
const tabs = [
  { to: '/lobby', label: 'nav.play' },
  { to: '/leaderboard', label: 'nav.leaderboard' },
  { to: '/friends', label: 'nav.friends' },
  { to: '/players', label: 'nav.findPlayers' },
] as const

type HeaderProps = {
  username?: string // logged in: show the tabs and the avatar
}

export function Header(props: HeaderProps) {
  const { t } = useTranslation()

  return (
    <header className="flex items-center justify-between gap-4 border-b-3 border-black px-4 py-3 md:px-8">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <img src={pieceImage('white', 'king')} alt="" className="size-6" />
          <span className="font-heading text-lg">Pixel Chess</span>
        </div>
        {props.username && (
          <nav aria-label={t('nav.label')} className="hidden gap-1 font-pixel text-sm md:flex">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) => `${isActive ? 'bg-black text-white' : ''} px-2 py-1`}
              >
                {t(tab.label)}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
      <div className="flex items-center gap-3">
        <LanguageSwitcher />
        {props.username && <Avatar username={props.username} size="s" status="online" />}
      </div>
    </header>
  )
}
