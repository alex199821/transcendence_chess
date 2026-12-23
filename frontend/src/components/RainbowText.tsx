import type { CSSProperties } from 'react'

// The rainbow, one color per letter, then it starts again. Bright enough to read with the
// black outline around each letter (see .rainbow-letter in src/index.css).
const COLORS = ['#ff3b30', '#ff9500', '#ffee32', '#2fd068', '#5fb2ff', '#7a78ff', '#d77ee6']

// A title whose letters each get the next rainbow color, but ONLY in rainbow mode: in the
// other themes the letters keep the normal text color, so it looks like plain text.
// Use it inside the title element: <h1 className="font-heading ..."><RainbowText text={...} /></h1>
export function RainbowText({ text }: { text: string }) {
  let colorIndex = 0 // counts letters only, so spaces don't use up a color

  return (
    <>
      {/* Screen readers read this whole text, not the single letters below. */}
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {[...text].map((char, i) => {
          if (char.trim() === '') return char // a space stays a normal space (lines can break there)
          const color = COLORS[colorIndex++ % COLORS.length]
          return (
            <span key={i} className="rainbow-letter" style={{ '--letter-color': color } as CSSProperties}>
              {char}
            </span>
          )
        })}
      </span>
    </>
  )
}
