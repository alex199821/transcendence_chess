// Every language the website offers. This is the ONLY list of languages in the app:
// the language switcher, the loading of translation files, <html lang>, plurals and
// date/number formatting all read from here.
//
// To add a language:
//   1. add one line below,
//   2. copy src/i18n/locales/en/ to src/i18n/locales/<code>/ and translate the values,
//   3. run `npm run i18n:check` to see that no key is missing.
//
// To add a dialect (like Swabian for German): the same, plus `fallback: '<parent code>'`.
// Then translate only the words that really differ: every key the dialect does not have
// is taken from the parent language (and from English if the parent lacks it too).
//
// `code`   – our own code. It is what the switcher shows, what is saved in the browser
//            and the folder name under locales/.
// `name`   – the language's name in that language itself, so people can find their own
//            language whatever language the page is in right now. Not translated on purpose.
// `locale` – the real BCP 47 tag. Browsers and i18next use it for plural rules, dates,
//            numbers and <html lang> (screen readers). This matters for our codes: `se` on
//            its own means Northern Sami and `sw` means Swahili, so they need a mapping.
//            A dialect uses its parent's locale: browsers have no rules for dialects.
// `fallback` – only for a dialect: the language its missing keys come from.
type LanguageInfo = { name: string; locale: string; fallback?: string }

export const LANGUAGES = {
  en: { name: 'English', locale: 'en-GB' },
  de: { name: 'Deutsch', locale: 'de-DE' },
  se: { name: 'Svenska', locale: 'sv-SE' },
  sw: { name: 'Schwäbisch', locale: 'de-DE', fallback: 'de' }, // dialect of German
} as const satisfies Record<string, LanguageInfo>

export type Language = keyof typeof LANGUAGES

export const DEFAULT_LANGUAGE: Language = 'en'

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[]

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value)
}

// Where a language's missing keys come from, nearest first, ending in the default language.
// fallbacksOf('sw') -> ['de', 'en'];  fallbacksOf('se') -> ['en'];  fallbacksOf('en') -> []
export function fallbacksOf(code: Language): Language[] {
  const chain: Language[] = []
  let next: string | undefined = (LANGUAGES[code] as LanguageInfo).fallback
  while (isLanguage(next) && !chain.includes(next) && next !== code) {
    chain.push(next)
    next = (LANGUAGES[next] as LanguageInfo).fallback
  }
  if (code !== DEFAULT_LANGUAGE && !chain.includes(DEFAULT_LANGUAGE)) chain.push(DEFAULT_LANGUAGE)
  return chain
}

// 'se' -> 'sv-SE'. Anything unknown gets the default language's locale.
export function localeOf(code: string | undefined): string {
  return isLanguage(code) ? LANGUAGES[code].locale : LANGUAGES[DEFAULT_LANGUAGE].locale
}

// A browser language tag ('sv-FI', 'de', 'en-US') -> our language, or undefined.
// It matches by the real locale (not by our code), so a Swedish browser gets 'se'.
// It tries the exact locale first, then the main language ('sv'). Dialects are skipped:
// they share their parent's locale, and a German browser should get German.
// People choose a dialect themselves in the switcher.
export function languageFromLocale(tag: string): Language | undefined {
  const wanted = tag.toLowerCase()
  const candidates = LANGUAGE_CODES.filter((code) => !(LANGUAGES[code] as LanguageInfo).fallback)
  const exact = candidates.find((code) => LANGUAGES[code].locale.toLowerCase() === wanted)
  if (exact) return exact
  const base = wanted.split('-')[0]
  return candidates.find((code) => LANGUAGES[code].locale.toLowerCase().split('-')[0] === base)
}
