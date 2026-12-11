// The color theme of the whole site: light (the normal design), dark, pitch (black, "finster")
// or rainbow.
//
// How it works: the chosen theme is written on <html data-theme="dark">, and src/index.css
// changes the colors for that attribute. The choice is saved in the browser (localStorage),
// and index.html applies it before the page is drawn, so it doesn't flash white on load.

export const THEMES = ['light', 'dark', 'pitch', 'rainbow'] as const
export type Theme = (typeof THEMES)[number]

const STORAGE_KEY = 'theme' // index.html reads the same key

function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

// The saved theme, or light if nothing (valid) is saved or the browser blocks storage.
export function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return isTheme(value) ? value : 'light'
  } catch {
    return 'light'
  }
}

// Switch the whole page to this theme and remember it.
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage blocked (e.g. private mode): the theme still works until the page is closed.
  }
}
