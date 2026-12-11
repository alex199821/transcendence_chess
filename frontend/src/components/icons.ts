import CheckIcon from '../assets/icons/check.svg?react'
import CloseIcon from '../assets/icons/close.svg?react'
import DrawIcon from '../assets/icons/draw.svg?react'
import EyeIcon from '../assets/icons/eye.svg?react'
import FlagIcon from '../assets/icons/flag.svg?react'
import FriendsIcon from '../assets/icons/friends.svg?react'
import HomeIcon from '../assets/icons/home.svg?react'
import LanguageIcon from '../assets/icons/language.svg?react'
import LogoutIcon from '../assets/icons/logout.svg?react'
import MenuIcon from '../assets/icons/menu.svg?react'
import MoonIcon from '../assets/icons/moon.svg?react'
import NightIcon from '../assets/icons/night.svg?react'
import PlusIcon from '../assets/icons/plus.svg?react'
import RainbowIcon from '../assets/icons/rainbow.svg?react'
import SearchIcon from '../assets/icons/search.svg?react'
import SettingsIcon from '../assets/icons/settings.svg?react'
import SunIcon from '../assets/icons/sun.svg?react'
import TrophyIcon from '../assets/icons/trophy.svg?react'
import UserIcon from '../assets/icons/user.svg?react'

// Every icon by name, so components can take icon="search" instead of an import.
export const icons = {
  check: CheckIcon,
  close: CloseIcon,
  draw: DrawIcon,
  eye: EyeIcon,
  flag: FlagIcon,
  friends: FriendsIcon,
  home: HomeIcon,
  language: LanguageIcon,
  logout: LogoutIcon,
  menu: MenuIcon,
  moon: MoonIcon,
  night: NightIcon,
  plus: PlusIcon,
  rainbow: RainbowIcon,
  search: SearchIcon,
  settings: SettingsIcon,
  sun: SunIcon,
  trophy: TrophyIcon,
  user: UserIcon,
}

export type IconName = keyof typeof icons
