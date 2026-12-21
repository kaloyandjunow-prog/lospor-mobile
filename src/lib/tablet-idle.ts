import { useEffect, useRef } from "react"
import { AppState, Platform } from "react-native"
import { endSessionKeepingLocalData } from "./api"
import { fetchTabletViewOrNull } from "./quick-login"
import { createIdleGuard, readTabletActivity, saveTabletActivity } from "./tablet-activity"
import { getTabletSecret } from "./tablet-secret"

const CHECK_EVERY_MS = 15_000
// Status can change the idle time, or remove the tablet, while someone is signed in: ask again now and then.
const REFRESH_EVERY_MS = 5 * 60_000

/** The idle minutes to enforce from a tablet view: none unless the tablet is registered and Status set a time. */
export function idleMinutesOf(view: { available: boolean; idleLogoutMinutes: number | null }): number | null {
  return view.available && view.idleLogoutMinutes ? view.idleLogoutMinutes : null
}

/**
 * Sign out after the hospital's idle time, on registered tablets only (quick login, 2026-12-11). Off unless Status
 * sets a time. Returns the function to call on any touch; in the browser, pointer and key events are watched too.
 * The time is checked on a timer, on every touch, when the app comes back to the screen and when it is opened again
 * (tablet-activity.ts). The sign-out keeps unsent edits (see endSessionKeepingLocalData).
 */
export function useTabletIdleLogout(signedIn: boolean): () => void {
  const touch = useRef<(() => void) | null>(null)
  const mark = useRef(() => { touch.current?.() }).current

  useEffect(() => {
    if (!signedIn) return
    let live = true
    const cleanups: (() => void)[] = []
    void (async () => {
      if (!await getTabletSecret()) return
      const stored = await readTabletActivity()
      if (!live) return
      const guard = createIdleGuard({
        stored,
        now: Date.now,
        onExpired: () => { void endSessionKeepingLocalData() },
        save: activity => { void saveTabletActivity(activity) },
      })
      if (!guard.check()) return
      touch.current = guard.touch
      const doc = Platform.OS === "web" && typeof document !== "undefined" ? document : null
      if (doc) {
        const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const
        events.forEach(name => doc.addEventListener(name, mark, { passive: true, capture: true }))
        const onVisible = () => { if (doc.visibilityState === "visible") guard.check() }
        doc.addEventListener("visibilitychange", onVisible)
        cleanups.push(() => {
          events.forEach(name => doc.removeEventListener(name, mark, { capture: true }))
          doc.removeEventListener("visibilitychange", onVisible)
        })
      } else {
        const subscription = AppState.addEventListener("change", state => { if (state === "active") guard.check() })
        cleanups.push(() => subscription?.remove())
      }
      // A failed read keeps the last known time.
      const refresh = () => fetchTabletViewOrNull()
        .then(view => { if (live && view) guard.setMinutes(idleMinutesOf(view)) })
        .catch(() => {})
      // The check runs even while no time is set, so a time Status sets later is picked up by the refresh.
      const timer = setInterval(guard.check, CHECK_EVERY_MS)
      const refresher = setInterval(() => { void refresh() }, REFRESH_EVERY_MS)
      cleanups.push(() => { clearInterval(timer); clearInterval(refresher) })
      void refresh()
    })()
    return () => {
      live = false
      touch.current = null
      cleanups.forEach(cleanup => cleanup())
    }
  }, [signedIn, mark])

  return mark
}
