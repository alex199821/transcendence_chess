import { useTranslation } from 'react-i18next'
import { useMe } from '../api/useMe'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { PageHead } from '../components/PageHead'
import { useLocale } from '../i18n/useLocale'

// When each text last changed. Update it together with locales/*/legal.json.
const LAST_UPDATED = { privacy: '2026-12-17', terms: '2026-12-01' }

type LegalPageProps = {
  document: 'privacy' | 'terms' // which text from locales/*/legal.json
}

// ---------------------------------------------------------------------------
// Privacy Policy and Terms of Service: a title, the date, then headings and paragraphs.
// Anyone can read them (the links are in the footer of the Log in page too).
// ---------------------------------------------------------------------------
export function LegalPage({ document }: LegalPageProps) {
  const { t } = useTranslation('legal')
  const locale = useLocale()
  const me = useMe({ optional: true }) // logged in: show the tabs; logged out: just the logo
  const sections = t(`${document}.sections`, { returnObjects: true })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(LAST_UPDATED[document]))

  return (
    <div className="flex min-h-screen flex-col">
      <Header username={me?.display_name} picture={me?.avatar_url} />

      <main className="flex w-full flex-1 flex-col gap-6 px-4 py-6 md:gap-8 md:px-16 md:py-12">
        <PageHead title={t(`${document}.title`)} subtitle={t('updated', { date })} />

        <article className="flex w-full max-w-180 flex-col gap-8">
          {sections.map((section) => (
            <section key={section.title} className="flex flex-col gap-3">
              <h2 className="font-pixel text-xl/7 font-semibold">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
        </article>
      </main>

      <Footer />
    </div>
  )
}
