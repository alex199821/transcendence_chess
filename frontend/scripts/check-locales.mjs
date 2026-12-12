// Compares every language with English (the reference) and lists what is wrong:
// missing files, missing keys, extra keys, and {{placeholders}} that do not match.
// A dialect (a language with `fallback` in languages.ts) may leave keys out on purpose:
// those come from its parent language, so they are only counted, not reported as errors.
// Run: npm run i18n:check   (exits with 1 if something is wrong, so CI can use it)
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LANGUAGES } from '../src/i18n/languages.ts'

const LOCALES = new URL('../src/i18n/locales/', import.meta.url).pathname
const REFERENCE = 'en'
const PLURAL = /_(zero|one|two|few|many|other)$/

// { "a": { "b": "x" } } -> Map { "a.b" => "x" }. Plural forms count as one key ("a.b").
function flatten(object, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value !== null && typeof value === 'object') flatten(value, path, out)
    else out.set(path.replace(PLURAL, ''), (out.get(path.replace(PLURAL, '')) ?? '') + String(value))
  }
  return out
}

const placeholders = (text) => new Set([...text.matchAll(/{{\s*(\w+)/g)].map((m) => m[1]))
const read = (language, file) => flatten(JSON.parse(readFileSync(join(LOCALES, language, file), 'utf8')))

const files = readdirSync(join(LOCALES, REFERENCE)).filter((f) => f.endsWith('.json'))
const folders = readdirSync(LOCALES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
const languages = Object.keys(LANGUAGES).filter((code) => code !== REFERENCE)

let problems = 0
const report = (message) => {
  problems++
  console.log(`  ${message}`)
}

for (const folder of folders) {
  if (!(folder in LANGUAGES)) report(`locales/${folder}/ is not listed in src/i18n/languages.ts`)
}

for (const language of languages) {
  const parent = LANGUAGES[language].fallback
  console.log(parent ? `${language} (dialect of ${parent}):` : `${language}:`)
  let inherited = 0
  for (const file of files) {
    const reference = read(REFERENCE, file)
    let keys
    if (existsSync(join(LOCALES, language, file))) keys = read(language, file)
    else if (parent) keys = new Map() // a dialect may skip a whole file
    else {
      report(`missing file ${file}`)
      continue
    }
    for (const [key, text] of reference) {
      if (!keys.has(key)) {
        if (parent) inherited++
        else report(`${file}: missing "${key}"`)
      } else {
        const want = [...placeholders(text)].sort().join()
        const got = [...placeholders(keys.get(key))].sort().join()
        if (want !== got) report(`${file}: "${key}" uses {{${got}}} instead of {{${want}}}`)
      }
    }
    for (const key of keys.keys()) if (!reference.has(key)) report(`${file}: extra "${key}" (not in ${REFERENCE})`)
  }
  if (inherited) console.log(`  (${inherited} key(s) taken from ${parent})`)
}

console.log(problems === 0 ? 'All translations complete.' : `${problems} problem(s).`)
process.exit(problems === 0 ? 0 : 1)
