import { useEffect, useRef } from "react"
import { Platform } from "react-native"
import { endSessionKeepingLocalData } from "./api"
import { fetchTabletViewOrNull } from "./quick-login"
import { getTabletSecret } from "./tablet-secret"

/** Whether a registered tablet has been left alone long enough to sign the person out. */
export function tabletIdleExpired(lastActivityAt: number, now: number, idleMinutes: number | null): boolean {
  return idleMinutes !== null && idleMinutes > 0 && now - lastActivityAt >= idleMinutes * 60_000
}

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
 * The sign-out keeps unsent edits (see endSessionKeepingLocalData).
 */
export function useTabletIdleLogout(signedIn: boolean): () => void {
  const lastActivity = useRef(Date.now())
  const mark = useRef(() => { lastActivity.current = Date.now() }).current

  useEffect(() => {
    if (!signedIn) return
    let live = true
    let timer: ReturnType<typeof setInterval> | null = null
    let refresher: ReturnType<typeof setInterval> | null = null
    let minutes: number | null = null
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const
    const doc = Platform.OS === "web" && typeof document !== "undefined" ? document : null
    void (async () => {
      if (!await getTabletSecret()) return
      // A failed first read keeps no limit only until the next refresh; a failed refresh keeps the last known one.
      const first = await fetchTabletViewOrNull()
      minutes = first ? idleMinutesOf(first) : null
      if (!live) return
      mark()
      events.forEach(name => doc?.addEventListener(name, mark, { passive: true, capture: true }))
      // The check runs even while no time is set, so a time Status sets later is picked up by the refresh below.
      timer = setInterval(() => {
        if (tabletIdleExpired(lastActivity.current, Date.now(), minutes)) {
          if (timer) clearInterval(timer)
          if (refresher) clearInterval(refresher)
          timer = null
          refresher = null
          void endSessionKeepingLocalData()
        }
      }, CHECK_EVERY_MS)
      refresher = setInterval(() => {
        void fetchTabletViewOrNull().then(view => { if (live && view) minutes = idleMinutesOf(view) }).catch(() => {})
      }, REFRESH_EVERY_MS)
    })()
    return () => {
      live = false
      if (timer) clearInterval(timer)
      if (refresher) clearInterval(refresher)
      events.forEach(name => doc?.removeEventListener(name, mark, { capture: true }))
    }
  }, [signedIn, mark])

  return mark
}
