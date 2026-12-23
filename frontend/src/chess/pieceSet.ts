import { useEffect, useSyncExternalStore } from 'react'

// The look of the chess pieces: the normal set, or "heaven & hell" (white pieces from
// src/assets/pieces/white_heaven/, black ones from black_hell/). Chosen with the pawn button
// in the header (PieceSetSwitcher.tsx), saved in the browser like the color theme.

export type PieceSet = 'classic' | 'heavenHell'

const STORAGE_KEY = 'pieceSet'

function loadPieceSet(): PieceSet {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'heavenHell' ? 'heavenHell' : 'classic'
  } catch {
    return 'classic'
  }
}

let current: PieceSet = loadPieceSet()
let gameRunning = false // a game is being played on this page: the set can't change then
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// The set in use right now (pieceImage() reads it).
export function currentPieceSet(): PieceSet {
  return current
}

// Switch every board and piece picture to this set and remember it.
export function setPieceSet(set: PieceSet) {
  current = set
  try {
    localStorage.setItem(STORAGE_KEY, set)
  } catch {
    // Storage blocked: the set still changes until the page is closed.
  }
  listeners.forEach((listener) => listener())
}

// Components that draw pieces call this, so they are drawn again when the set changes.
export function usePieceSet(): PieceSet {
  return useSyncExternalStore(subscribe, currentPieceSet)
}

export function isGameRunning(): boolean {
  return gameRunning
}

// A game page calls this with "is a game going on right now?". While it is, the pawn button
// refuses to change the set. When the page closes, the lock is lifted again.
export function useLockPieceSet(running: boolean) {
  useEffect(() => {
    gameRunning = running
    return () => {
      gameRunning = false
    }
  }, [running])
}
