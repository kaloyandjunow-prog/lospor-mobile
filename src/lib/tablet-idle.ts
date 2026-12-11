import { useEffect, useRef } from "react"
import { Platform } from "react-native"
import { endSessionKeepingLocalData } from "./api"
import { fetchTabletView } from "./quick-login"
import { getTabletSecret } from "./tablet-secret"

/** Whether a registered tablet has been left alone long enough to sign the person out. */
export function tabletIdleExpired(lastActivityAt: number, now: number, idleMinutes: number | null): boolean {
  return idleMinutes !== null && idleMinutes > 0 && now - lastActivityAt >= idleMinutes * 60_000
}

const CHECK_EVERY_MS = 15_000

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
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const
    const doc = Platform.OS === "web" && typeof document !== "undefined" ? document : null
    void (async () => {
      if (!await getTabletSecret()) return
      const view = await fetchTabletView()
      if (!live || !view.available || !view.idleLogoutMinutes) return
      const minutes = view.idleLogoutMinutes
      mark()
      events.forEach(name => doc?.addEventListener(name, mark, { passive: true, capture: true }))
      timer = setInterval(() => {
        if (tabletIdleExpired(lastActivity.current, Date.now(), minutes)) {
          if (timer) clearInterval(timer)
          timer = null
          void endSessionKeepingLocalData()
        }
      }, CHECK_EVERY_MS)
    })()
    return () => {
      live = false
      if (timer) clearInterval(timer)
      events.forEach(name => doc?.removeEventListener(name, mark, { capture: true }))
    }
  }, [signedIn, mark])

  return mark
}
