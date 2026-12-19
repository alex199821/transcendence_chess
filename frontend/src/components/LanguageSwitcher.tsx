import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { languageIcon } from '../i18n/languageIcons'
import { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_CODES, isLanguage, type Language } from '../i18n/languages'
import { icons } from './icons'
import { useDismiss } from './useDismiss'

// A language's own icon (from src/assets/languages/), or nothing if it has none.
function LanguageIcon({ code }: { code: Language }) {
  const src = languageIcon(code)
  if (!src) return null
  return <img src={src} alt="" className="w-5 h-3 shrink-0 object-contain [image-rendering:pixelated]" />
}

// The language menu. It reads and changes the app-wide language itself (no props),
// and lists every language from src/i18n/languages.ts.
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const GlobeIcon = icons.language
  const current: Language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE

  useDismiss(open, useCallback(() => setOpen(false), []), root)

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
        // Open: yellow, like the chosen language in the list. Closed: white, black on hover (like the buttons).
        className={`${open ? 'bg-yellow-400' : 'bg-white hover:bg-black hover:text-white'} flex items-center gap-1 border-3 md:gap-2 border-black px-2 py-1 font-pixel font-medium shadow-pixel-sm
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <LanguageIcon code={current} />
        {current.toUpperCase()}
        {/* No globe on phones: the header has no room for it. */}
        <span className="hidden md:block">
          <GlobeIcon />
        </span>
      </button>
      {open && (
        <ul aria-label={t('language.label')} className="absolute right-0 z-10 mt-1 w-44 border-2 border-black bg-white font-pixel">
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
                <LanguageIcon code={code} />
                {LANGUAGES[code].name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
