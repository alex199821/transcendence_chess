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

## Notes

- Call the backend with relative paths (`/api/...`, `/socket.io`). Never write `https://localhost:8443` in the code.
- Files in `public/` are served as they are, e.g. `public/avatars/default.png` → `/avatars/default.png` (the default profile picture).
- Piece images live in `src/assets/pieces/`. Get their URL with `pieceImage('white', 'king')` from `src/chess/pieceImages.ts`.
- `src/App.tsx` is a placeholder that only checks the backend is reachable. Replace it.
