from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from app.config import settings
from app.game.engine import ChessGame

router = APIRouter(tags=["dev"], include_in_schema=False)

_game = ChessGame()


class MoveIn(BaseModel):
    from_sq: str
    to_sq: str
    promotion: Literal["q", "r", "b", "n"] | None = None


@router.get("/api/dev/testing-ui", response_class=HTMLResponse)
async def testing_ui() -> HTMLResponse:
    if settings.environment == "production":
        raise HTTPException(status_code=404)
    return HTMLResponse(TESTING_UI_HTML)


@router.get("/api/dev/chess/state")
async def chess_state() -> dict:
    if settings.environment == "production":
        raise HTTPException(status_code=404)
    return {"fen": _game.fen(), "turn": _game.turn(), "status": _game.status()}


@router.get("/api/dev/chess/moves")
async def chess_moves(square: str) -> dict:
    if settings.environment == "production":
        raise HTTPException(status_code=404)
    info = _game.legal_moves_from(square)
    return {"from": square, "to": info["to"], "promotions": info["promotions"]}


@router.post("/api/dev/chess/move")
async def chess_move(move: MoveIn) -> dict:
    if settings.environment == "production":
        raise HTTPException(status_code=404)
    ok = _game.apply_move(move.from_sq, move.to_sq, move.promotion)
    return {
        "ok": ok,
        "move": move.model_dump(),
        "state": {
            "fen": _game.fen(),
            "turn": _game.turn(),
            "status": _game.status(),
        },
    }

@router.post("/api/dev/chess/resign")
async def chess_resign() -> dict:
    if settings.environment == "production":
        raise HTTPException(status_code=404)
    ok = _game.resign()
    return {
        "ok": ok,
        "state": {
            "fen": _game.fen(),
            "turn": _game.turn(),
            "status": _game.status(),
        },
    }

@router.post("/api/dev/chess/reset")
async def chess_reset() -> dict:
    if settings.environment == "production":
        raise HTTPException(status_code=404)
    _game.reset()
    return {
        "ok": True,
        "state": {
            "fen": _game.fen(),
            "turn": _game.turn(),
            "status": _game.status(),
        },
    }

TESTING_UI_HTML = r"""<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Chess Testing UI</title>
  <style>
    body { font-family: sans-serif; padding: 2rem; }
    #board { display: grid; grid-template-columns: repeat(8, 64px);
             grid-template-rows: repeat(8, 64px); }
    .sq { width: 64px; height: 64px; display: flex;
          align-items: center; justify-content: center; font-size: 40px; }
    .light { background: #f0d9b5; }
    .dark  { background: #b58863; }
    .sq.selected { outline: 3px solid #2e7d32; outline-offset: -3px; }
    .sq.target   { box-shadow: inset 0 0 0 6px rgba(46,125,50,.45); cursor: pointer; }
    #status { margin-top: 1rem; }
    #actions { margin-top: .5rem; display: flex; gap: .5rem; }
    .promo { position: fixed; z-index: 100; display: flex; flex-direction: column;
             background: #fff; border: 1px solid #333; border-radius: 4px;
             box-shadow: 0 2px 8px rgba(0,0,0,.3); }
    .promo.hidden { display: none; }
    .promo button { width: 48px; height: 48px; font-size: 32px; padding: 0;
                    border: none; background: #fff; cursor: pointer; line-height: 1; }
    .promo button:hover { background: #eee; }
  </style>
</head>
<body>
  <h1>Chess Testing UI</h1>
  <div id="board"></div>
  <div id="status">loading…</div>
  <div id="actions">
    <button id="reset" type="button">Reset</button>
    <button id="resign" type="button">Resign</button>
  </div>
  <div id="promo" class="promo hidden"></div>
  <script>
    const boardEl = document.getElementById('board');
    const statusEl = document.getElementById('status');
    const promoEl = document.getElementById('promo');

    const GLYPHS = {
      K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
      k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
    };

    const TERMINAL = new Set([
      'checkmate', 'stalemate', 'resigned', 'draw_agreed',
      'threefold_repetition', 'fifty_moves',
      'fivefold_repetition', 'seventyfive_moves',
      'insufficient_material', 'timeout', 'variant_win', 'variant_loss',
    ]);

    function parseFen(fen) {
      const rows = fen.split(' ')[0].split('/');
      const cells = [];
      for (const row of rows) {
        for (const ch of row) {
          if (/\d/.test(ch)) {
            for (let i = 0; i < Number(ch); i++) cells.push(null);
          } else {
            cells.push(ch);
          }
        }
      }
      return cells;
    }

    const squareName = (idx) => {
      const file = 'abcdefgh'[idx % 8];
      const rank = 8 - Math.floor(idx / 8);
      return file + rank;
    };

    let selected = null;
    let highlighted = [];
    let promotions = [];
    let pendingPromotion = null;
    let gameOver = false;

    function render(fen, turn, status) {
      gameOver = TERMINAL.has(status);
      const cells = parseFen(fen);
      boardEl.innerHTML = '';
      cells.forEach((piece, idx) => {
        const sq = squareName(idx);
        const div = document.createElement('div');
        const light = (Math.floor(idx / 8) + (idx % 8)) % 2 === 0;
        div.className = 'sq ' + (light ? 'light' : 'dark');
        if (selected === sq) div.classList.add('selected');
        if (highlighted.includes(sq)) div.classList.add('target');
        div.textContent = piece ? GLYPHS[piece] : '';
        div.dataset.square = sq;
        div.addEventListener('click', (ev) => onSquareClick(sq, ev));
        boardEl.appendChild(div);
      });
      statusEl.textContent = 'turn: ' + turn + ' — status: ' + status;
    }

    async function refresh() {
      const res = await fetch('/api/dev/chess/state');
      const s = await res.json();
      render(s.fen, s.turn, s.status);
    }

    async function sendMove(from, to, promotion) {
      const res = await fetch('/api/dev/chess/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from_sq: from, to_sq: to, promotion }),
      });
      const data = await res.json();
      selected = null;
      highlighted = [];
      promotions = [];
      if (!data.state) { statusEl.textContent = 'move failed'; return; }
      render(data.state.fen, data.state.turn, data.state.status);
      if (!data.ok) statusEl.textContent += ' — illegal move';
    }

    function openPromotionPicker(from, to) {
      pendingPromotion = { from, to };
      const target = document.querySelector('.sq[data-square="' + to + '"]');
      const rect = target.getBoundingClientRect();
      const isWhite = to.endsWith('8');
      const glyphs = isWhite
        ? { q: '♕', r: '♖', b: '♗', n: '♘' }
        : { q: '♛', r: '♜', b: '♝', n: '♞' };
      promoEl.innerHTML = '';
      const btnSize = 48;
      const h = 4 * btnSize + 2;
      let top = rect.top;
      if (top + h > window.innerHeight) top = rect.bottom - h;
      promoEl.style.left = rect.left + 'px';
      promoEl.style.top = Math.max(0, top) + 'px';
      for (const code of ['q', 'r', 'b', 'n']) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = glyphs[code];
        btn.addEventListener('click', async (ev) => {
          ev.stopPropagation();
          const p = pendingPromotion;
          closePromotionPicker(false);
          await sendMove(p.from, p.to, code);
        });
        promoEl.appendChild(btn);
      }
      promoEl.classList.remove('hidden');
    }

    function closePromotionPicker(cancel) {
      pendingPromotion = null;
      promoEl.classList.add('hidden');
      promoEl.innerHTML = '';
      if (cancel) {
        selected = null;
        highlighted = [];
        promotions = [];
        refresh();
      }
    }

    async function onSquareClick(sq, ev) {
      if (gameOver) return;
      if (pendingPromotion) return;

      if (selected && highlighted.includes(sq)) {
        if (promotions.includes(sq)) {
          ev.stopPropagation();
          openPromotionPicker(selected, sq);
          return;
        }
        await sendMove(selected, sq, null);
        return;
      }

      const res = await fetch('/api/dev/chess/moves?square=' + sq);
      const data = await res.json();
      if (data.to.length === 0) {
        selected = null;
        highlighted = [];
        promotions = [];
      } else {
        selected = sq;
        highlighted = data.to;
        promotions = data.promotions;
      }
      await refresh();
    }

    document.addEventListener('click', (ev) => {
      if (!pendingPromotion) return;
      if (promoEl.contains(ev.target)) return;
      closePromotionPicker(true);
    });

    document.addEventListener('keydown', (ev) => {
      if (!pendingPromotion) return;
      if (ev.key === 'Escape') closePromotionPicker(true);
    });

    document.getElementById('reset').addEventListener('click', async () => {
      if (pendingPromotion) closePromotionPicker(false);
      const res = await fetch('/api/dev/chess/reset', { method: 'POST' });
      const data = await res.json();
      selected = null;
      highlighted = [];
      promotions = [];
      if (!data.state) { statusEl.textContent = 'reset failed'; return; }
      render(data.state.fen, data.state.turn, data.state.status);
    });

    document.getElementById('resign').addEventListener('click', async () => {
      if (pendingPromotion) closePromotionPicker(false);
      const res = await fetch('/api/dev/chess/resign', { method: 'POST' });
      const data = await res.json();
      selected = null;
      highlighted = [];
      promotions = [];
      if (!data.state) { statusEl.textContent = 'resign failed'; return; }
      render(data.state.fen, data.state.turn, data.state.status);
      if (!data.ok) statusEl.textContent += ' — resign rejected';
    });

    refresh();
  </script>
</body>
</html>"""