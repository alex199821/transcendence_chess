import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { THEMES, applyTheme, savedTheme, type Theme } from '../theme'
import { icons, type IconName } from './icons'
import { useDismiss } from './useDismiss'

// The icon for each theme.
const THEME_ICONS: Record<Theme, IconName> = { light: 'sun', dark: 'moon', pitch: 'night', rainbow: 'rainbow' }

// The color theme menu in the header: light, dark, pitch black or rainbow mode. Built like the language
// menu next to it (LanguageSwitcher.tsx). The theme itself is applied by src/theme.ts.
export function ThemeSwitcher() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState<Theme>(savedTheme)
  const root = useRef<HTMLDivElement>(null)
  const CurrentIcon = icons[THEME_ICONS[current]]

  useDismiss(open, useCallback(() => setOpen(false), []), root)

  function choose(theme: Theme) {
    applyTheme(theme) // changes the page and saves the choice
    setCurrent(theme)
    setOpen(false)
  }

  return (
    <div ref={root} className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t('theme.current', { name: t(`theme.${current}`) })}
        onClick={() => setOpen(!open)}
        // Open: yellow, like the chosen theme in the list. Closed: white, black on hover (like the buttons).
        className={`${open ? 'bg-yellow-400' : 'bg-white hover:bg-black hover:text-white'} flex items-center border-3 border-black px-2 py-1 font-pixel font-medium shadow-pixel-sm
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <CurrentIcon />
      </button>
      {open && (
        <ul aria-label={t('theme.label')} className="absolute right-0 z-10 mt-1 w-52 border-2 border-black bg-white font-pixel">
          {THEMES.map((theme) => {
            const Icon = icons[THEME_ICONS[theme]]
            return (
              <li key={theme}>
                <button
                  type="button"
                  aria-current={theme === current}
                  onClick={() => choose(theme)}
                  className={`${theme === current ? 'bg-yellow-400' : 'hover:bg-yellow-100'} flex w-full items-center gap-2 px-2 py-1 text-left`}
                >
                  <span className="w-6">{theme === current && <icons.check />}</span>
                  <Icon />
                  {t(`theme.${theme}`)}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
