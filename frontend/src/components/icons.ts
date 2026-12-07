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
import PlusIcon from '../assets/icons/plus.svg?react'
import SearchIcon from '../assets/icons/search.svg?react'
import SettingsIcon from '../assets/icons/settings.svg?react'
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
  plus: PlusIcon,
  search: SearchIcon,
  settings: SettingsIcon,
  trophy: TrophyIcon,
  user: UserIcon,
}

export type IconName = keyof typeof icons
