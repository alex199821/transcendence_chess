import { useEffect, useState } from 'react'

// 64 seconds -> "0:01:04", 4530 seconds -> "1:15:30"
function format(milliseconds: number): string {
  const total = Math.floor(milliseconds / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

type StopwatchProps = {
  startedAt: number | null // Date.now() of the moment it started, or null = not started (shows 0:00:00)
  stoppedAt?: number | null // Date.now() of the moment it stopped (e.g. game over), or null = still running
}

// A running clock h:mm:ss. It counts from `startedAt`, so it stays correct even if the
// browser slows the timer down (e.g. in a background tab).
export function Stopwatch({ startedAt, stoppedAt = null }: StopwatchProps) {
  const [now, setNow] = useState(() => Date.now())
  const running = startedAt !== null && stoppedAt === null

  // While running: look at the clock 4 times a second, so the seconds change on time.
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer) // stop the timer when it stops or the page is left
  }, [running])

  const end = stoppedAt ?? now
  const elapsed = startedAt === null ? 0 : Math.max(0, end - startedAt)

  return (
    // text-[2.925rem] = text-4xl (2.25rem) + 30%
    <p role="timer" className="font-pixel text-[2.925rem] font-semibold tabular-nums">
      {format(elapsed)}
    </p>
  )
}
