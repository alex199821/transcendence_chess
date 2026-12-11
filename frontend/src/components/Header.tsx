import { useState } from 'react'
import { NavLink } from 'react-router'
import { pieceImage } from '../chess/pieceImages'
import { Avatar } from './Avatar'
import { LanguageSwitcher, type Language } from './LanguageSwitcher'

// The tabs of the logged-in pages. Only /lobby exists so far; the other pages come later.
const tabs = [
  { to: '/lobby', label: 'Play' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/friends', label: 'Friends' },
  { to: '/players', label: 'Find players' },
]

type HeaderProps = {
  username?: string // logged in: show the tabs and the avatar
}

export function Header(props: HeaderProps) {
  // TODO: move the language to app-wide state when we add translations.
  const [language, setLanguage] = useState<Language>('en')

  return (
    <header className="flex items-center justify-between gap-4 border-b-3 border-black px-4 py-3 md:px-8">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <img src={pieceImage('white', 'king')} alt="" className="size-6" />
          <span className="font-heading text-lg">Pixel Chess</span>
        </div>
        {props.username && (
          <nav className="hidden gap-1 font-pixel text-sm md:flex">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) => `${isActive ? 'bg-black text-white' : ''} px-2 py-1`}
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
      <div className="flex items-center gap-3">
        <LanguageSwitcher value={language} onChange={setLanguage} />
        {props.username && <Avatar username={props.username} size="s" status="online" />}
      </div>
    </header>
  )
}
