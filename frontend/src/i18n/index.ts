// Sets up i18next once for the whole app. Imported a single time, in main.tsx.
//
// In components, use the hook:
//   const { t } = useTranslation()          // 'common' namespace
//   const { t } = useTranslation('auth')    // another namespace (= another JSON file)
//   t('nav.play')                           // key paths are checked by TypeScript
import i18n, { type BackendModule, type LanguageDetectorModule, type ResourceLanguage } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, fallbacksOf, isLanguage, languageFromLocale, localeOf } from './languages'

// ---------------------------------------------------------------------------
// Translation files: src/i18n/locales/<language>/<namespace>.json
// Vite finds them by itself, so a new language or namespace needs no code here.
// ---------------------------------------------------------------------------

// English is the default and fallback language: it is part of the main bundle, so the
// page never waits for it. (Vite needs a fixed path here, so 'en' is written out.)
const english = import.meta.glob<ResourceLanguage>('./locales/en/*.json', { eager: true, import: 'default' })

// Every other language is a separate small file, downloaded only when someone picks it.
const lazyLocales = import.meta.glob<ResourceLanguage>(['./locales/*/*.json', '!./locales/en/*.json'], {
  import: 'default',
})

// './locales/en/auth.json' -> 'auth'
function namespaceOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1, -'.json'.length)
}

// The namespaces are the file names in locales/en/.
export const NAMESPACES = Object.keys(english).map(namespaceOf)

const englishResources = Object.fromEntries(
  Object.entries(english).map(([path, data]) => [namespaceOf(path), data]),
)

// Tells i18next how to load a namespace of a language that is not in the bundle.
const lazyBackend: BackendModule = {
  type: 'backend',
  init() {},
  read(language, namespace, callback) {
    const load = lazyLocales[`./locales/${language}/${namespace}.json`]
    if (!load) {
      // No such file (yet): every key falls back to English.
      callback(null, {})
      return
    }
    load().then(
      (data) => callback(null, data),
      (error: Error) => callback(error, false),
    )
  },
}

// ---------------------------------------------------------------------------
// Which language to start with, and remembering the user's choice.
// ---------------------------------------------------------------------------
const STORAGE_KEY = 'language'

function readStoredLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null // storage blocked (private mode etc.)
  }
}

// 1. The language the user picked before (saved in this browser).
// 2. Else the first browser language we offer (a Swedish browser gets 'se').
// 3. Else nothing: i18next uses the fallback language (English).
const languageDetector: LanguageDetectorModule = {
  type: 'languageDetector',
  detect() {
    const stored = readStoredLanguage()
    if (isLanguage(stored)) return stored
    for (const tag of navigator.languages ?? [navigator.language]) {
      const language = languageFromLocale(tag)
      if (language) return language
    }
    return undefined
  },
  cacheUserLanguage(language) {
    try {
      localStorage.setItem(STORAGE_KEY, language)
    } catch {
      // storage blocked: the choice lasts until the page is reloaded
    }
  },
}

// Keep <html lang="…"> correct, for screen readers, spell checking and hyphenation.
i18n.on('languageChanged', (language) => {
  document.documentElement.lang = localeOf(language)
})

i18n
  .use(lazyBackend)
  .use(languageDetector)
  .use(initReactI18next)
  .init({
    resources: { [DEFAULT_LANGUAGE]: englishResources },
    partialBundledLanguages: true, // English is bundled, the rest come from lazyBackend
    supportedLngs: LANGUAGE_CODES,
    // A missing key comes from the next language in the chain: sw -> de -> en, se -> en.
    fallbackLng: {
      ...Object.fromEntries(LANGUAGE_CODES.map((code) => [code, fallbacksOf(code)])),
      default: [DEFAULT_LANGUAGE],
    },
    load: 'currentOnly', // our codes have no regions ('de', not 'de-DE')
    ns: NAMESPACES,
    defaultNS: 'common',
    interpolation: { escapeValue: false }, // React already escapes what it shows
    // While developing, warn in the console about a key that is missing in every language
    // of the chain. (A dialect leaving out a key on purpose is not reported.)
    saveMissing: import.meta.env.DEV,
    missingKeyHandler: (languages, namespace, key) => {
      console.warn(`[i18n] missing key "${namespace}:${key}" for ${languages.join(', ')}`)
    },
  })

// i18next picks plural rules ("1 game" / "2 games") by language code. Our codes 'se' and
// 'sw' are other languages' codes (Northern Sami, Swahili), so give it the real locale.
const pluralResolver = i18n.services.pluralResolver
const getRule = pluralResolver.getRule.bind(pluralResolver)
pluralResolver.getRule = (code: string, options?: object) => getRule(localeOf(code), options)

export default i18n
