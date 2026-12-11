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

Open http://localhost:5173. The dev server forwards `/api` and `/socket.io` to the backend in Docker (see `vite.config.ts`), so `make` must be running.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on http://localhost:5173 |
| `npm run build` | Type-check, then build into `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm run i18n:check` | List missing or extra translation keys in every language |
| `npm run i18n:translate` | Machine-translate missing keys with DeepL (`DEEPL_API_KEY=… npm run i18n:translate`, or `-- --dry-run` to only list them) |

## Translations (i18n)

Every text on the site comes from `src/i18n/locales/<language>/<namespace>.json` ([react-i18next](https://react.i18next.com)). Never write visible text straight into a component.

```tsx
const { t } = useTranslation()            // common.json
const { t } = useTranslation('auth')      // auth.json
t('nav.play')                             // "Play" / "Spielen" / "Spela" / "Schbiela"
t('games.progress', { move: 14, count: 3 }) // placeholders and plurals (_one / _other)
```

- **New text:** add the key to `locales/en/…` first (English is the reference; TypeScript only accepts keys that exist there), then to every other language. `npm run i18n:check` shows what is missing. To get a first draft for the other languages, run `npm run i18n:translate` (DeepL), then read and fix the new texts.
- **New language:** add one line to `src/i18n/languages.ts`, copy `locales/en/` to `locales/<code>/` and translate it. The switcher, loading and saving pick it up by themselves.
- **New dialect** (e.g. Swabian for German): same as a new language, plus `fallback: 'de'` in `languages.ts`. Translate only the keys that differ; every missing key shows the German text (then English). A German browser still gets German; people pick the dialect in the switcher.
- **New namespace (JSON file):** add it in `locales/en/` and the other languages, and add one line to `src/i18n/i18next.d.ts`.
- **Errors in state:** keep the translation *key* in state (`setError('errors.network')`) and call `t(error)` when rendering, so the message follows a language switch.
- **Dates and numbers:** use `Intl` with `useLocale()` from `src/i18n/useLocale.ts`, never `i18n.language`. Our codes `se` and `sw` are other languages for the browser (Northern Sami, Swahili); `languages.ts` maps them to their real locales (`sv-SE`, `de-DE`).
- English is in the main bundle; other languages are downloaded only when chosen. The choice is saved in `localStorage` (`language`); on the first visit the browser language is used.

## Notes

- Call the backend with relative paths (`/api/...`, `/socket.io`). Never write `https://localhost:8443` in the code.
- Files in `public/` are served as they are, e.g. `public/avatars/default.jpg` → `/avatars/default.jpg` (the default profile picture).
- Piece images live in `src/assets/pieces/`. Get their URL with `pieceImage('white', 'king')` from `src/chess/pieceImages.ts`.
- `src/App.tsx` is a placeholder that only checks the backend is reachable. Replace it.
