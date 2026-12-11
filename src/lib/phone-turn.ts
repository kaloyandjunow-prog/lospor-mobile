import { useEffect } from "react"
import { Platform } from "react-native"
import { backLayers } from "@/lib/back-layers"
import { sidewaysView } from "@/lib/sideways-view"

/**
 * Turning the phone sideways opens the lane view of the new layout, and turning it back upright closes it (10.13.2).
 *
 * The app is locked upright, so the screen itself does not turn on an Android phone: the turn is read from the
 * phone's motion sensor (gravity). An iPhone ignores the lock and turns the page itself, so there the page becoming
 * wider than tall is the turn. Only a change counts: a phone already held sideways when the timetable opens does not
 * open the view, and one closed with ✕ while sideways stays closed until the phone has been upright again. A popup
 * that is open (a card, a menu, an opened row) is never covered by it.
 */
export type PhoneTilt = "upright" | 1 | -1

/** Gravity this far along an axis (m/s²) and clearly more than across it is a held phone; flat on a table is neither. */
const HELD = 6.5
const CLEARLY = 1.5
/** A tilt counts once it has held this long, so a phone swung past sideways does not open the view. */
export const TILT_SETTLE_MS = 350

/**
 * The way a phone is held from the gravity its sensor reports. `x` is across the screen (to the right), `y` up it.
 * Chrome reports the push against gravity (upright, y ≈ +9.8); Safari the pull (y ≈ -9.8): `flip` is -1 there.
 * 1: top to the left; -1: top to the right; null: flat or in between.
 */
export function tiltFromGravity(x: number, y: number, flip: 1 | -1 = 1): PhoneTilt | null {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  if (ay >= HELD && ay >= ax * CLEARLY) return "upright"
  if (ax >= HELD && ax >= ay * CLEARLY) return Math.sign(x) * flip > 0 ? 1 : -1
  return null
}

/** What a settled change of tilt does to the lane view. */
export function onTiltChange(previous: PhoneTilt | null, next: PhoneTilt, view: { isOpen: boolean; popupOpen: boolean }): "open" | "close" | "turn" | null {
  if (next === "upright") return view.isOpen && previous !== null && previous !== "upright" ? "close" : null
  if (view.isOpen) return "turn"
  // The first reading only tells how the phone was already held.
  if (previous === null || view.popupOpen) return null
  return "open"
}

function apply(previous: PhoneTilt | null, next: PhoneTilt) {
  const isOpen = sidewaysView.isOpen()
  const action = onTiltChange(previous, next, { isOpen, popupOpen: backLayers.count > 0 })
  if (action === "close") sidewaysView.close()
  else if ((action === "open" || action === "turn") && next !== "upright") sidewaysView.open(next)
}

/** While `enabled` (the new layout's timetable of a started case), watches the phone being turned. Web only. */
export function usePhoneTurn(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== "web" || typeof window === "undefined") return
    const apple = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent)
    let settled: PhoneTilt | null = null
    let pending: PhoneTilt | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    // Once the sensor speaks it alone decides: in a page that turns too, the two would disagree on the side.
    let sensor = false
    const touch = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches
    const seen = (tilt: PhoneTilt | null) => {
      if (tilt === null || tilt === pending) return
      pending = tilt
      if (timer) clearTimeout(timer)
      if (tilt === settled) return
      timer = setTimeout(() => {
        timer = null
        const before = settled
        settled = tilt
        apply(before, tilt)
      }, TILT_SETTLE_MS)
    }
    const onMotion = (event: DeviceMotionEvent) => {
      const g = event.accelerationIncludingGravity
      if (g?.x == null || g.y == null) return
      sensor = true
      seen(tiltFromGravity(g.x, g.y, apple ? -1 : 1))
    }
    // A page that turns by itself (iPhone, or a phone without the lock): a phone's page wider than tall is sideways.
    const onResize = () => {
      const { innerWidth: w, innerHeight: h } = window
      if (sensor || !touch || Math.min(w, h) >= 600) return
      seen(w > h ? 1 : "upright")
    }
    window.addEventListener("devicemotion", onMotion)
    window.addEventListener("resize", onResize)
    onResize()
    return () => {
      window.removeEventListener("devicemotion", onMotion)
      window.removeEventListener("resize", onResize)
      if (timer) clearTimeout(timer)
    }
  }, [enabled])
}
