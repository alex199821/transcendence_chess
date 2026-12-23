import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { pieceImage } from '../chess/pieceImages'
import { isGameRunning, setPieceSet, usePieceSet } from '../chess/pieceSet'

// How long the "not during a game" message stays.
const MESSAGE_MS = 3000

// The square pawn button in the header: switches the pieces between the normal set and
// "heaven & hell" (white -> heaven, black -> hell) and back. Not allowed while a game is
// running (then it shows a short message instead). The icon is the pawn of the current set.
export function PieceSetSwitcher() {
  const { t } = useTranslation()
  const set = usePieceSet()
  const [blocked, setBlocked] = useState(false) // show the "not during a game" message

  // Hide the message again after a few seconds.
  useEffect(() => {
    if (!blocked) return
    const timer = setTimeout(() => setBlocked(false), MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [blocked])

  function toggle() {
    if (isGameRunning()) {
      setBlocked(true)
      return
    }
    setPieceSet(set === 'classic' ? 'heavenHell' : 'classic')
  }

  return (
    // shrink-0: the header must not squeeze it narrower when space is tight (it stays square).
    <div className="relative inline-block shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-label={t('pieceSet.current', { name: t(`pieceSet.${set}`) })}
        title={t('pieceSet.current', { name: t(`pieceSet.${set}`) })}
        // p-1 on all four sides around the 24px pawn = a square, exactly as high as the theme button next to it.
        className="flex items-center justify-center border-3 border-black bg-white p-1 shadow-pixel-sm hover:bg-black
          focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
      >
        <img src={pieceImage('white', 'pawn', set)} alt="" className="size-6 [image-rendering:pixelated]" />
      </button>
      {blocked && (
        // role="status": screen readers read it out when it appears.
        <p
          role="status"
          className="absolute right-0 z-20 mt-1 w-56 border-2 border-black bg-orange-500 px-2 py-1 font-pixel text-sm font-semibold"
        >
          {t('pieceSet.notDuringGame')}
        </p>
      )}
    </div>
  )
}
