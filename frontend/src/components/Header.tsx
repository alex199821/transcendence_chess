import { useState } from 'react'
import { LanguageSwitcher, type Language } from './LanguageSwitcher'

export function Header() {
  // TODO: move the language to app-wide state when we add translations.
  const [language, setLanguage] = useState<Language>('en')

  return (
    <header className="flex items-center justify-between border-b-3 border-black px-4 py-3 md:px-8">
      <div className="flex items-center gap-2">
        <img src="/pieces/white/white_king.png" alt="" className="size-6" />
        <span className="font-heading text-lg">Pixel Chess</span>
      </div>
      <LanguageSwitcher value={language} onChange={setLanguage} />
    </header>
  )
}
