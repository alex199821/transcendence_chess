import { useState } from 'react'
import { icons } from './icons'

const languages = {
  en: 'English',
  de: 'Deutsch',
  se: 'Svenska',
  sw: 'Schwäbisch'
}

export type Language = keyof typeof languages

type LanguageSwitcherProps = {
  value: Language
  onChange: (lang: Language) => void
}

export function LanguageSwitcher(props: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false)
  const LanguageIcon = icons.language
  const codes = Object.keys(languages) as Language[]

  function choose(lang: Language) {
    props.onChange(lang)
    setOpen(false)
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`${open ? 'bg-black text-white' : 'bg-white'} flex items-center gap-1 border-2 border-black px-2 py-1 font-pixel font-semibold
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <LanguageIcon />
        {props.value.toUpperCase()}
      </button>
      {open && (
        <ul className="absolute right-0 z-10 mt-1 w-36 border-2 border-black bg-white font-pixel">
          {codes.map((code) => (
            <li key={code}>
              <button
                type="button"
                onClick={() => choose(code)}
                className={`${code === props.value ? 'bg-yellow-400' : 'hover:bg-yellow-100'} flex w-full items-center gap-2 px-2 py-1 text-left`}
              >
                <span className="w-6">{code === props.value && <icons.check />}</span>
                {languages[code]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
