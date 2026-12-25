import { useEffect, type MutableRefObject } from "react"
import { useSaveOnLeave } from "@/lib/use-save-on-leave"

/** Saves the postoperative form after a pause in the typing, and at once when the screen is left. */
export function usePostopAutosaveTimer({ timerRef, autosave, loading, values }: {
  timerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>
  autosave: () => Promise<void>
  loading: boolean
  /** The form as watched: a change of it starts the pause again. */
  values: unknown
}): void {
  useSaveOnLeave(timerRef, autosave)
  useEffect(() => {
    if (loading) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      void autosave()
    }, 900)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [autosave, loading, timerRef, values])
}
