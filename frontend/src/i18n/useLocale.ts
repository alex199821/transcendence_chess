import { useTranslation } from 'react-i18next'
import { localeOf } from './languages'

// The real locale of the current language ('se' -> 'sv-SE'), for Intl:
//   const locale = useLocale()
//   new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
//   new Intl.NumberFormat(locale).format(1234.5)
// Never pass i18n.language to Intl directly: our codes 'se' and 'sw' mean other languages there.
export function useLocale(): string {
  const { i18n } = useTranslation()
  return localeOf(i18n.resolvedLanguage)
}
