# Frontend

React + Vite + TypeScript + Tailwind CSS.

## Run it

**Everything in Docker** (what evaluators run), from the repo root:

```bash
make
```

Open https://localhost:8443. The `web` image builds this folder (`npm ci && npm run build`) and nginx serves the result. After changing frontend code, run `make` again.

**While developing** (page reloads on every save):

```bash
make
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server forwards `/api`, `/socket.io` and uploaded pictures (`/avatars/…`) to the backend in Docker (see `vite.config.ts`), so `make` must be running. Can't log in on 5173? The login cookie has the `Secure` flag, which normally restricts it to HTTPS. Chrome treats `http://localhost` as a special case and accepts it there; Safari has been stricter and may silently drop it. The `http://localhost:5173` + `Secure` cookie combination is therefore not officially supported. If login fails, use Chrome for this workflow, or open https://localhost:8443 where the cookie is always valid.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on http://localhost:5173 |
| `npm run build` | Type-check, then build into `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm run i18n:check` | List missing or extra translation keys in every language |
| `npm run i18n:translate` | Machine-translate missing keys with DeepL (`DEEPL_API_KEY=… npm run i18n:translate`, or `-- --dry-run` to only list them) |

## Translations (i18n)

The whole site is translated with [i18next](https://www.i18next.com) + [react-i18next](https://react.i18next.com).
Languages: English (`en`), German (`de`), Swedish (`se`) and Swabian (`sw`, a German dialect).
**Rule: never write visible text straight into a component.** Every text comes from a JSON file.

### How it fits together

| File | What it is |
| --- | --- |
| `src/i18n/languages.ts` | The list of languages: code, name in the switcher, locale for dates and numbers, `fallback` for dialects |
| `src/i18n/locales/<language>/<namespace>.json` | The texts. One file per page or topic: `common`, `auth`, `lobby`, `leaderboard`, `friends`, `players`, `profile`, `settings`, `legal`, `dev` |
| `src/i18n/index.ts` | Setup: which language to use, loading the files, what to show when a text is missing |
| `src/i18n/i18next.d.ts` | Makes keys type-checked: a typo in `t('…')` fails `npm run build` |
| `src/i18n/useLocale.ts` | The real locale (`se` → `sv-SE`) for `Intl` dates and numbers |
| `src/components/LanguageSwitcher.tsx` | The menu in the header |
| `scripts/check-locales.mjs` | `npm run i18n:check` |
| `scripts/translate-missing.mjs` | `npm run i18n:translate` (DeepL) |

- **Which language:** the one saved in the browser (`localStorage`, key `language`), else the browser language, else English.
- **Loading:** English is in the main bundle; the other languages are downloaded only when someone picks them.
- **Missing text:** shows the fallback instead: Swabian → German → English, every other language → English.
- **Switching:** `i18n.changeLanguage(code)` re-renders every text at once, saves the choice and sets `<html lang>`.

### Use it in a component

```tsx
const { t } = useTranslation()                         // common.json
const { t } = useTranslation(['settings', 'common'])   // settings.json first, common.json with a prefix
t('nav.play')                                          // "Play" / "Spielen" / "Spela" / "Schbiela"
t('common:actions.cancel')                             // a text from another file
t('memberSince', { date })                             // fills {{date}} in the text
t('games.progress', { move: 14, count: 3 })            // plural: picks progress_one or progress_other by count
```

### Everyday tasks

- **Change a word:** edit the text (right side) in `locales/<language>/<file>.json`. Never rename the key (left side) in only one language.
- **Add a text:**
  1. Add the key to `locales/en/<file>.json` (English is the reference; TypeScript only accepts keys that exist there).
  2. Add it to `de` and `se` by hand, **or** let DeepL write a first draft: `DEEPL_API_KEY=… npm run i18n:translate`.
  3. Use it: `t('yourKey')`.
  4. Run `npm run i18n:check`; it must say `All translations complete.`
- **Text from the server** (e.g. an error): keep the translation *key* in state (`setError('common:errors.network')`) and call `t(error)` when rendering, so the message changes with the language.
- **Dates and numbers:** `new Intl.DateTimeFormat(useLocale(), …)`. Never pass `i18n.language` to `Intl`: our codes `se` and `sw` are Northern Sami and Swahili for the browser.

### Machine translation with DeepL

```bash
npm run i18n:translate -- --dry-run          # only list what is missing (no key needed)
DEEPL_API_KEY=your-key npm run i18n:translate      # translate everything missing
DEEPL_API_KEY=your-key npm run i18n:translate -- de   # only German
```

- Get a key at <https://www.deepl.com/pro-api> (the free plan is enough). **Never commit it.**
- Only missing texts are translated; existing ones are never changed. `{{placeholders}}` stay as they are. Dialects are skipped.
- It is a first draft: read the new texts (`git diff`) and fix them, especially short buttons and chess words.
- In lists (the sections of `legal.json`) add new items at the **end**: items are matched by position.

### Add a language, dialect or file

- **New language:** add one line to `src/i18n/languages.ts`, copy `locales/en/` to `locales/<code>/`, then translate (by hand or with `npm run i18n:translate -- <code>`). The switcher, loading and saving pick it up by themselves.
- **New dialect** (like Swabian): the same, plus `fallback: 'de'` in `languages.ts`. Translate only what differs; the rest shows the parent language. DeepL can't write dialects, so do it by hand.
- **New file (namespace):** create it in `locales/en/` and the other languages, and add one line to `src/i18n/i18next.d.ts`.

## Notes

- Call the backend with relative paths (`/api/...`, `/socket.io`). Never write `https://localhost:8443` in the code.
- Files in `public/` are served as they are, e.g. `public/avatars/default.jpg` → `/avatars/default.jpg` (the default profile picture).
- Piece images live in `src/assets/pieces/`. Get their URL with `pieceImage('white', 'king')` from `src/chess/pieceImages.ts`.
- `src/App.tsx` lists every page (route). Add a `<Route>` there for a new page.