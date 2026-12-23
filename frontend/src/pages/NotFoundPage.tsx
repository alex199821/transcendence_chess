import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useMe } from '../api/useMe'
import { Button } from '../components/Button'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { PageHead } from '../components/PageHead'

// Shown for every address that is not in the list in App.tsx, e.g. a typo.
export function NotFoundPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const me = useMe({ optional: true }) // logged in: show the tabs; logged out: just the logo

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      <main className="flex w-full flex-1 flex-col items-start gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        <PageHead title={t('notFound.title')} subtitle={t('notFound.text')} />
        {/* "/" is the Log in page; if you're logged in, it sends you on to the lobby. */}
        <Button variant="primary" onClick={() => navigate('/')}>
          {t('notFound.back')}
        </Button>
      </main>

      <Footer />
    </div>
  )
}
