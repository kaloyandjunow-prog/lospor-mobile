import { useEffect, useRef, type MutableRefObject } from "react"

/**
 * Leaving the screen sends the autosave still waiting for its pause, instead of dropping it (10.18.0). Call it before
 * the effect that sets the timer: that effect's cleanup cancels it, and cleanups run in order.
 */
export function useSaveOnLeave(timerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>, save: () => void | Promise<void>) {
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save })
  useEffect(() => () => {
    if (!timerRef.current) return
    clearTimeout(timerRef.current)
    timerRef.current = null
    void saveRef.current()
  }, [timerRef])
}
