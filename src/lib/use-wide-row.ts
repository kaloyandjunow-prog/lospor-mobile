import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Animated } from "react-native"
import { COLLAPSE_RANGE, COLLAPSE_START } from "@/lib/header-collapse"
import { wideRowAfterScroll, wideRowFoldsOn } from "@/lib/intraop-row-text"

const OPEN_MS = 220
/** No scroll for this long: the list stands still. */
const STILL_MS = 160

/**
 * The row of the timetable tapped wide (10.20.0). It opens in place, and folds back as the list is scrolled: slowly, in
 * step with the finger, whichever way it goes. The list's position is not written while it moves, so the header, which
 * folds by that position, is not moved by the row. A row scrolled out of sight is closed once the list stands still, and
 * then the list is moved by what the row gave back, so nothing on the screen shifts -- unless that would open the header.
 */
export function useWideRow(minimum: number, scrollTo: (y: number) => void) {
  const [wide, setWide] = useState<number | null>(null)
  const [folding, setFolding] = useState<number | null>(null)
  const height = useRef(new Animated.Value(minimum)).current
  const foldingHeight = useRef(new Animated.Value(minimum)).current
  // What the scroll handler works with; it runs on every frame and must not wait for a render.
  const at = useRef({ col: null as number | null, height: minimum, full: minimum, opening: false, lastY: 0 }).current

  const fold = useCallback(() => {
    if (at.col === null) return
    setFolding(at.col)
    foldingHeight.setValue(at.height)
    Animated.timing(foldingHeight, { toValue: minimum, duration: OPEN_MS, useNativeDriver: false }).start(() => setFolding(null))
    at.col = null
    at.height = minimum
    setWide(null)
  }, [at, foldingHeight, minimum])

  const open = useCallback((col: number, full: number) => {
    Object.assign(at, { col, height: full, full, opening: true })
    height.setValue(minimum)
    setWide(col)
    Animated.timing(height, { toValue: full, duration: OPEN_MS, useNativeDriver: false }).start(() => { at.opening = false })
  }, [at, height, minimum])

  /** Something was entered in the wide row, here or on another device: it grows, unless it is already folding. */
  const resize = useCallback((full: number) => {
    if (at.col === null || at.full === full) return
    if (at.height === at.full) {
      at.height = full
      if (!at.opening) height.setValue(full)
    }
    at.full = full
  }, [at, height])

  const still = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shiftTo = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (shiftTo.current === null) return
    scrollTo(shiftTo.current)
    shiftTo.current = null
  }, [scrollTo, wide])

  const settle = useCallback((y: number, viewport: number, rowTop: number) => {
    if (at.col === null) return
    const extra = at.height - minimum
    const above = rowTop + at.height <= y
    if (!above && rowTop < y + viewport) {
      // Never left cut in the middle: once it has begun to fold it folds to the end, a mere nudge opens it again.
      if (at.height === at.full) return
      if (wideRowFoldsOn(at.height, at.full)) { fold(); return }
      at.height = at.full
      Animated.timing(height, { toValue: at.full, duration: OPEN_MS, useNativeDriver: false }).start()
      return
    }
    if (above) {
      if (y - extra < COLLAPSE_START + COLLAPSE_RANGE) return
      at.lastY = y - extra
      shiftTo.current = y - extra
    }
    at.col = null
    at.height = minimum
    setWide(null)
  }, [at, fold, height, minimum])

  /** The list moved to `y`; `rowTop` is where the wide row starts in it. */
  const scrolled = useCallback((y: number, viewport: number, rowTop: number) => {
    if (still.current) clearTimeout(still.current)
    if (at.col !== null) still.current = setTimeout(() => settle(y, viewport, rowTop), STILL_MS)
    const moved = Math.abs(y - at.lastY)
    at.lastY = y
    if (at.col === null || at.opening || moved === 0) return
    const next = wideRowAfterScroll({ height: at.height, minimum, moved, onScreen: rowTop + at.height > y && rowTop < y + viewport })
    if (next === at.height) return
    at.height = next
    height.setValue(next)
    if (next <= minimum) { at.col = null; setWide(null) }
  }, [at, settle, height, minimum])

  /** How much taller the list is for the wide row. */
  const extra = useCallback(() => at.col === null ? 0 : at.height - minimum, [at, minimum])

  useEffect(() => () => { if (still.current) clearTimeout(still.current); height.stopAnimation(); foldingHeight.stopAnimation() }, [foldingHeight, height])
  return useMemo(() => ({ wide, folding, height, foldingHeight, open, fold, resize, scrolled, extra }), [extra, fold, folding, foldingHeight, height, open, resize, scrolled, wide])
}
