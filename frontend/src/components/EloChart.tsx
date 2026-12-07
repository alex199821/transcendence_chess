import { useTranslation } from 'react-i18next'
import type { RatingPoint } from '../api/types'
import { useLocale } from '../i18n/useLocale'

// Round steps for the grid lines: the smallest one that gives at most 3 lines is used.
const STEPS = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]

// The round ratings between the lowest and the highest, e.g. 1191..1302 -> 1200, 1250, 1300 (as in Figma).
function gridFor(lowest: number, highest: number): number[] {
  const linesWith = (step: number) => {
    const lines = []
    for (let value = Math.ceil(lowest / step) * step; value <= highest; value += step) lines.push(value)
    return lines
  }
  const step = STEPS.find((s) => linesWith(s).length <= 3) ?? STEPS[STEPS.length - 1]
  return linesWith(step)
}

// The rating after each game, oldest first, as a pixel line chart (Figma: Profile, "Elo over time").
// Points and labels are HTML placed in %, so the squares stay square at any width.
export function EloChart({ history }: { history: RatingPoint[] }) {
  const { t } = useTranslation('profile')
  const locale = useLocale()

  if (history.length === 0) return <p>{t('noRating')}</p>

  // The lowest rating is at the bottom, the highest at the top. Only one rating: put it in the middle.
  const lowest = Math.min(...history.map((p) => p.elo))
  const highest = Math.max(...history.map((p) => p.elo))
  const bottom = lowest === highest ? lowest - 25 : lowest
  const top = lowest === highest ? highest + 25 : highest
  const grid = gridFor(bottom, top)
  const y = (elo: number) => ((top - elo) / (top - bottom)) * 100 // % from the top
  const x = (index: number) => (history.length === 1 ? 50 : (index / (history.length - 1)) * 100)
  const points = history.map((point, index) => ({ x: x(index), y: y(point.elo) }))

  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
  const first = history[0]
  const last = history[history.length - 1]

  return (
    <div
      role="img"
      aria-label={t('chart', {
        from: first.elo,
        to: last.elo,
        start: day.format(new Date(first.date)),
        end: day.format(new Date(last.date)),
      })}
      className="relative h-59 w-full font-pixel text-sm text-gray-600"
    >
      {/* Grid: a grey line and its rating for each round number. */}
      <div className="absolute top-6 right-2 left-12 h-36">
        {grid.map((value) => (
          <div key={value} className="absolute inset-x-0 h-0.5 -translate-y-1/2 bg-gray-600" style={{ top: `${y(value)}%` }}>
            <span className="absolute right-full mr-2 -translate-y-1/2">{value}</span>
          </div>
        ))}

        {/* The line and one square per game; the newest is the big yellow one. */}
        <div className="absolute inset-x-2 inset-y-0">
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <polyline
              points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="black"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map((p, index) => (
            <span
              key={index}
              className={`${index === points.length - 1 ? 'size-3.5 border-3 border-black bg-yellow-400' : 'size-2 bg-black'} absolute -translate-1/2`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            />
          ))}
        </div>
      </div>

      {/* Time axis with the first and last date. */}
      <div className="absolute top-49 right-2 left-12 h-0.75 bg-black" />
      <span className="absolute top-52.5 left-12">{day.format(new Date(first.date))}</span>
      <span className="absolute top-52.5 right-2">{day.format(new Date(last.date))}</span>
    </div>
  )
}
