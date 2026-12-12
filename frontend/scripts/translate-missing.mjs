// Fills in missing translations with DeepL: every key that is in English (the reference)
// but not yet in another language gets machine-translated and written into that
// language's JSON file. Texts that already exist are never changed.
//
//   npm run i18n:translate -- --dry-run    only list what is missing (no API key needed)
//   npm run i18n:translate                 translate everything missing, in every language
//   npm run i18n:translate -- de           only German (any language codes from languages.ts)
//
// Needs a DeepL API key (the free plan is enough): https://www.deepl.com/pro-api
//   DEEPL_API_KEY=your-key npm run i18n:translate
// Never commit the key. Keys ending in ":fx" are free-plan keys and use the free API.
//
// Afterwards: read the new texts (git diff), fix what sounds wrong, then npm run i18n:check.
// Machine translation is a first draft: short button labels and chess words need a human look.
// Dialects (a `fallback` in languages.ts, e.g. Swabian) are skipped: DeepL cannot write them,
// and their missing keys already come from the parent language.
// Lists (like the sections in legal.json) are matched by position: add new items at the END,
// otherwise the items after a new one no longer line up with the English ones.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LANGUAGES } from '../src/i18n/languages.ts'

const LOCALES = new URL('../src/i18n/locales/', import.meta.url).pathname
const REFERENCE = 'en'
const BATCH = 50 // DeepL accepts at most 50 texts per request
// Sent with every text so DeepL knows what it translates (not translated, not billed).
const CONTEXT = 'User interface of Pixel Chess, a website to play chess online: buttons, labels and short messages.'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const only = args.filter((a) => !a.startsWith('--'))

// ---------------------------------------------------------------------------
// Which languages, and their DeepL codes
// ---------------------------------------------------------------------------

// 'de-DE' -> 'DE', 'sv-SE' -> 'SV'. English and Portuguese need the country too ('EN-GB').
function deeplCode(locale) {
  const [base] = locale.split('-')
  return ['en', 'pt'].includes(base) ? locale.toUpperCase() : base.toUpperCase()
}

for (const code of only) {
  if (!(code in LANGUAGES)) fail(`"${code}" is not in src/i18n/languages.ts`)
}
const targets = Object.entries(LANGUAGES).filter(
  ([code, info]) => code !== REFERENCE && !info.fallback && (only.length === 0 || only.includes(code)),
)

// ---------------------------------------------------------------------------
// Find what is missing
// ---------------------------------------------------------------------------

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

// Every text in `reference` whose path does not exist in `target`, as [path, text].
// Paths are lists of keys, e.g. ['privacy', 'sections', 0, 'title'] (arrays keep their index).
function missingTexts(reference, target, path = []) {
  const missing = []
  for (const [key, value] of Object.entries(reference)) {
    const index = Array.isArray(reference) ? Number(key) : key
    const there = target?.[index]
    if (value !== null && typeof value === 'object') missing.push(...missingTexts(value, there, [...path, index]))
    else if (typeof there !== 'string') missing.push([[...path, index], value])
  }
  return missing
}

// Put `text` at `path` in `target`, creating objects and arrays like the reference has them.
function setText(target, reference, path, text) {
  let node = target
  let shape = reference
  for (const [i, key] of path.entries()) {
    shape = shape[key]
    if (i === path.length - 1) node[key] = text
    else {
      node[key] ??= Array.isArray(shape) ? [] : {}
      node = node[key]
    }
  }
}

const files = readdirSync(join(LOCALES, REFERENCE)).filter((f) => f.endsWith('.json'))
const work = [] // { code, file, target, reference, missing }
for (const [code] of targets) {
  for (const file of files) {
    const reference = readJson(join(LOCALES, REFERENCE, file))
    const path = join(LOCALES, code, file)
    const target = existsSync(path) ? readJson(path) : {}
    const missing = missingTexts(reference, target)
    if (missing.length > 0) work.push({ code, file, path, target, reference, missing })
  }
}

if (work.length === 0) {
  console.log('Nothing is missing: every language has every English text.')
  process.exit(0)
}

for (const { code, file, missing } of work) {
  console.log(`${code}/${file}: ${missing.length} missing`)
  for (const [path] of missing) console.log(`  ${path.join('.')}`)
}
if (dryRun) process.exit(0)

// ---------------------------------------------------------------------------
// Translate and write
// ---------------------------------------------------------------------------

const key = process.env.DEEPL_API_KEY
if (!key) fail('Set DEEPL_API_KEY first (see the top of this file). Use --dry-run to only list what is missing.')
const api =
  process.env.DEEPL_API_URL ?? (key.endsWith(':fx') ? 'https://api-free.deepl.com/v2/translate' : 'https://api.deepl.com/v2/translate')

// {{name}} must come back unchanged, so it is sent as an XML tag DeepL does not touch.
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const unescape = (s) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
const protect = (text) => escape(text).replace(/{{\s*\w+\s*}}/g, (p) => `<keep>${p}</keep>`)
const restore = (text) => unescape(text.replace(/<keep>(.*?)<\/keep>/g, '$1'))

async function translate(texts, targetLang) {
  const response = await fetch(api, {
    method: 'POST',
    headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: texts.map(protect),
      source_lang: 'EN',
      target_lang: targetLang,
      context: CONTEXT,
      formality: 'prefer_less', // we say "du", not "Sie"
      tag_handling: 'xml',
      ignore_tags: ['keep'],
    }),
  })
  if (!response.ok) fail(`DeepL answered ${response.status}: ${await response.text()}`)
  const body = await response.json()
  return body.translations.map((t) => restore(t.text))
}

let total = 0
for (const { code, file, path, target, reference, missing } of work) {
  const targetLang = deeplCode(LANGUAGES[code].locale)
  for (let start = 0; start < missing.length; start += BATCH) {
    const batch = missing.slice(start, start + BATCH)
    const translated = await translate(batch.map(([, text]) => text), targetLang)
    batch.forEach(([textPath], i) => setText(target, reference, textPath, translated[i]))
  }
  writeFileSync(path, `${JSON.stringify(target, null, 2)}\n`)
  total += missing.length
  console.log(`wrote ${code}/${file}`)
}
console.log(`Translated ${total} text(s). Check them (git diff), then run npm run i18n:check.`)

function fail(message) {
  console.error(message)
  process.exit(1)
}
