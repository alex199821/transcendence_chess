import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useNavigate } from 'react-router'
import { signOut } from '../api/signOut'
import { pieceImage } from '../chess/pieceImages'
import { usePieceSet } from '../chess/pieceSet'
import { Avatar } from './Avatar'
import { icons } from './icons'
import { LanguageSwitcher } from './LanguageSwitcher'
import { RainbowText } from './RainbowText'
import { PieceSetSwitcher } from './PieceSetSwitcher'
import { ThemeSwitcher } from './ThemeSwitcher'
import { useDismiss } from './useDismiss'

// The tabs of the logged-in pages. `label` is a translation key (locales/*/common.json).
const tabs = [
  { to: '/lobby', label: 'nav.play' },
  { to: '/leaderboard', label: 'nav.leaderboard' },
  { to: '/friends', label: 'nav.friends' },
  { to: '/players', label: 'nav.findPlayers' },
] as const

// The pages of my account, in the avatar menu (PC) and at the end of the phone menu.
const accountLinks = [
  { to: '/profile', label: 'nav.profile' },
  { to: '/settings', label: 'nav.settings' },
] as const

type MenuLink = (typeof tabs)[number] | (typeof accountLinks)[number]

type HeaderProps = {
  username?: string // logged in: show the tabs, the avatar and (on phones) the menu button
  picture?: string // my avatar_url
}

// Top of every page. PC (lg and wider): logo, tabs, theme, language, avatar menu.
// Phone and tablet: logo, theme, language, and a menu button that opens the tabs and account links.
export function Header(props: HeaderProps) {
  usePieceSet() // the logo king follows the piece set (pawn button)
  const { t } = useTranslation()
  const navigate = useNavigate()

  async function logOut() {
    await signOut()
    navigate('/')
  }

  return (
    <header className="relative flex items-center gap-1.5 border-b-3 border-black bg-white px-4 py-3 md:gap-6 md:px-6">
      <Link to={props.username ? '/lobby' : '/'} className="flex shrink-0 items-center gap-2">
        <img src={pieceImage('white', 'king')} alt="" className="size-9 [image-rendering:pixelated]" />
        {/* Very small phones (under 360px): only the king; screen readers still read the name. */}
        <span className="font-pixel max-[374px]:sr-only text-lg/7 font-semibold md:font-heading md:text-2xl/8 md:font-bold"><RainbowText text="Pixel Chess" /></span>
      </Link>

      {props.username && (
        <nav aria-label={t('nav.label')} className="hidden gap-2 font-pixel lg:flex">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `${isActive ? 'bg-black text-white' : 'hover:bg-yellow-400'} px-3 py-2 font-medium`
              }
            >
              {t(tab.label)}
            </NavLink>
          ))}
        </nav>
      )}

      <div className="flex-1" />
      <PieceSetSwitcher />
      <ThemeSwitcher />
      <LanguageSwitcher />
      {props.username && <AccountMenu username={props.username} picture={props.picture} onLogOut={logOut} />}
      {props.username && <PhoneMenu onLogOut={logOut} />}
    </header>
  )
}

// ---------------------------------------------------------------------------
// PC: my avatar. Click it for Profile, Settings and Log out.
// ---------------------------------------------------------------------------
function AccountMenu(props: { username: string; picture?: string; onLogOut: () => void }) {
  const { username, onLogOut } = props
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, useCallback(() => setOpen(false), []), root)

  return (
    <div ref={root} className="relative hidden lg:block">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t('nav.account')}
        onClick={() => setOpen(!open)}
        // A black frame around the picture on hover and while the menu is open
        // (outline = drawn outside the box, so nothing moves; offset-2 = 2px gap to the picture).
        className={`${open ? 'outline-3 outline-offset-2 outline-black' : ''} block hover:outline-3 hover:outline-offset-2 hover:outline-black
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <Avatar username={username} src={props.picture} size="s" status="online" />
      </button>
      {open && (
        <MenuList className="right-0 mt-2 w-44">
          <MenuLinks onLogOut={onLogOut} links={accountLinks} />
        </MenuList>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Phone and tablet: the menu button. It opens every tab, then Profile, Settings and Log out.
// ---------------------------------------------------------------------------
function PhoneMenu({ onLogOut }: { onLogOut: () => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const MenuIcon = icons.menu
  useDismiss(open, useCallback(() => setOpen(false), []), root)

  return (
    <div ref={root} className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t('nav.menu')}
        onClick={() => setOpen(!open)}
        className={`${open ? 'bg-black text-white' : 'bg-white'} block border-3 border-black p-1 shadow-pixel-sm
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <MenuIcon />
      </button>
      {open && (
        // Full width, right under the header.
        <MenuList className="inset-x-0 top-full border-x-0 border-t-0 border-b-3">
          <MenuLinks onLogOut={onLogOut} links={[...tabs, ...accountLinks]} />
        </MenuList>
      )}
    </div>
  )
}

function MenuList({ className, children }: { className: string; children: ReactNode }) {
  return <ul className={`${className} absolute z-20 border-2 border-black bg-white font-pixel`}>{children}</ul>
}

// The links of a menu, then Log out. The current page is black, like the PC tabs.
function MenuLinks(props: { links: readonly MenuLink[]; onLogOut: () => void }) {
  const { t } = useTranslation()
  const LogoutIcon = icons.logout
  return (
    <>
      {props.links.map((link) => (
        <li key={link.to}>
          <NavLink
            to={link.to}
            className={({ isActive }) =>
              `${isActive ? 'bg-black text-white' : 'hover:bg-yellow-100'} block px-4 py-3 font-medium`
            }
          >
            {t(link.label)}
          </NavLink>
        </li>
      ))}
      <li className="border-t-2 border-black">
        <button
          type="button"
          onClick={props.onLogOut}
          className="flex w-full items-center gap-2 px-4 py-3 text-left font-medium hover:bg-yellow-100"
        >
          <LogoutIcon />
          {t('nav.logout')}
        </button>
      </li>
    </>
  )
}
