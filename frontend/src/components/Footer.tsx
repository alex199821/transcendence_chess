import { useTranslation } from 'react-i18next'

export function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 bg-black px-4 py-3 font-pixel text-sm text-white md:px-8">
      <nav className="flex gap-4">
        <a href="/privacy" className="underline">{t('footer.privacy')}</a>
        <a href="/terms" className="underline">{t('footer.terms')}</a>
      </nav>
      <span>ft_transcendence 2026</span>
    </footer>
  )
}
