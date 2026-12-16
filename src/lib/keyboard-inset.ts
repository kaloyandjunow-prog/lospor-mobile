import { useEffect, useState } from "react"
import { Platform } from "react-native"

/**
 * How much of the screen the on-screen keyboard covers, in the PWA (10.16). The app and every popup leave that much
 * room at the bottom, so nothing is drawn behind the keyboard: a form re-centres above it, a sheet sits on it.
 *
 * Android Chrome shrinks the page itself (interactive-widget=resizes-content, scripts/patch-pwa.mjs): the visible area
 * and the page are then the same height and this is 0, so the room is never taken twice. Safari on iPhone keeps the page
 * at full height and reports the keyboard only through visualViewport: this is the room it covers. Native apps get 0;
 * there the window itself resizes.
 */
export function keyboardInset(view: { innerHeight: number; visualViewport?: { height: number; offsetTop: number } | null }): number {
  const visible = view.visualViewport
  if (!visible) return 0
  const covered = Math.round(view.innerHeight - visible.height - visible.offsetTop)
  // Browser bars sliding in and out move the visible area a little; a keyboard is far taller.
  return covered >= 80 ? covered : 0
}

export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !window.visualViewport) return
    const viewport = window.visualViewport
    const update = () => setInset(keyboardInset(window))
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    update()
    return () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
    }
  }, [])
  return inset
}
