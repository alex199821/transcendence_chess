import type { Language } from './languages'

// The icon next to each language in the language switcher.
//
// To add or change one: put an image into src/assets/languages/ named after the language
// code from languages.ts, e.g. de.png, se.svg, sw.webp. Nothing else to do: it is found here
// by its name. A language without a file simply shows no icon.
const files = import.meta.glob<string>('../assets/languages/*.{png,svg,webp,jpg,jpeg,gif}', {
  eager: true,
  import: 'default',
})

// '../assets/languages/de.png' -> 'de'
function codeOf(path: string): string {
  const fileName = path.split('/').pop() ?? ''
  return fileName.slice(0, fileName.lastIndexOf('.'))
}

// The URL of a language's icon, or undefined if there is no file for it.
export function languageIcon(code: Language): string | undefined {
  const path = Object.keys(files).find((file) => codeOf(file) === code)
  return path ? files[path] : undefined
}
