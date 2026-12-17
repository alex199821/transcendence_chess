import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

// Bottom of every page, Log in included: the Privacy Policy and Terms of Service (required by the subject).
export function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-black px-4 py-4 font-pixel text-white md:px-6">
      <nav className="flex flex-wrap gap-x-4 gap-y-1 font-medium">
        <Link to="/privacy" className="underline hover:text-yellow-400">{t('footer.privacy')}</Link>
        <Link to="/terms" className="underline hover:text-yellow-400">{t('footer.terms')}</Link>
      </nav>
      <span className="text-sm">ft_transcendence 2026</span>
    </footer>
  )
}
