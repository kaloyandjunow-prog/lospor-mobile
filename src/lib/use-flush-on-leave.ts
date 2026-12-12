import { useEffect } from "react"

type TimerRef = { current: ReturnType<typeof setTimeout> | null }

/**
 * On leaving the preop screen: a pending debounced autosave was about to fire, so flush it instead of just
 * cancelling, or edits made in the last 2 s before navigating away are silently lost (never sent to the server,
 * never written to the local draft fallback either, since that only happens inside the timer body). Other
 * timers are simply cleared.
 */
export function useFlushOnLeave(otherTimer: TimerRef, autosaveTimer: TimerRef, flush: { current: () => void }) {
  useEffect(() => () => {
    if (otherTimer.current) clearTimeout(otherTimer.current)
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current)
      flush.current()
    }
  }, [otherTimer, autosaveTimer, flush])
}
