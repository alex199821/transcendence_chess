import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_CODES, isLanguage, type Language } from '../i18n/languages'
import { icons } from './icons'

// The language menu. It reads and changes the app-wide language itself (no props),
// and lists every language from src/i18n/languages.ts.
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const LanguageIcon = icons.language
  const current: Language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE

  // Close the menu on a click outside it or on Escape.
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function choose(language: Language) {
    i18n.changeLanguage(language) // also saves the choice in the browser
    setOpen(false)
  }

  return (
    <div ref={root} className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t('language.current', { name: LANGUAGES[current].name })}
        onClick={() => setOpen(!open)}
        className={`${open ? 'bg-black text-white' : 'bg-white'} flex items-center gap-1 border-2 border-black px-2 py-1 font-pixel font-semibold
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <LanguageIcon />
        {current.toUpperCase()}
      </button>
      {open && (
        <ul aria-label={t('language.label')} className="absolute right-0 z-10 mt-1 w-36 border-2 border-black bg-white font-pixel">
          {LANGUAGE_CODES.map((code) => (
            <li key={code}>
              <button
                type="button"
                lang={LANGUAGES[code].locale}
                aria-current={code === current}
                onClick={() => choose(code)}
                className={`${code === current ? 'bg-yellow-400' : 'hover:bg-yellow-100'} flex w-full items-center gap-2 px-2 py-1 text-left`}
              >
                <span className="w-6">{code === current && <icons.check />}</span>
                {LANGUAGES[code].name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
