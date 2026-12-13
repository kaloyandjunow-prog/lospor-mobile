import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Animated, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import { headerCollapseProgress } from "@/lib/header-collapse"

type HeaderCollapseContextValue = {
  progress: Animated.Value
  collapsed: boolean
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  scrollEventThrottle: number
  /** How many px the header gives the list when it folds; the chrome measures it. */
  setCollapseRoom: (px: number) => void
}

const HeaderCollapseContext = createContext<HeaderCollapseContextValue | null>(null)

/**
 * Keeps the intraoperative chrome in sync with whichever tab is scrolling.
 * Progress is derived from absolute scroll position, so a fast swipe cannot
 * make the header overshoot or expose a transparent frame between states.
 */
export function IntraopHeaderCollapseProvider({ activeKey, children }: { activeKey: string; children: ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current
  const [collapsed, setCollapsed] = useState(false)
  const room = useRef(0)
  const current = useRef(0)
  const setCollapseRoom = useCallback((px: number) => { room.current = Math.max(0, px) }, [])

  useEffect(() => {
    progress.stopAnimation()
    progress.setValue(0)
    current.current = 0
    setCollapsed(false)
  }, [activeKey, progress])

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
    // A short dead-zone prevents the header moving when a clinician only
    // nudges the list; the long interpolation keeps the transition calm.
    // A list too short to stay scrolled with the header folded keeps it open.
    const next = headerCollapseProgress(contentOffset.y, {
      contentHeight: contentSize?.height, viewportHeight: layoutMeasurement?.height, room: room.current, progress: current.current,
    })
    if (next === current.current) return
    current.current = next
    progress.setValue(next)
    setCollapsed(previous => next >= 0.98 ? true : next <= 0.02 ? false : previous)
  }, [progress])

  const value = useMemo(() => ({ progress, collapsed, onScroll, scrollEventThrottle: 16, setCollapseRoom }), [collapsed, onScroll, progress, setCollapseRoom])
  return <HeaderCollapseContext.Provider value={value}>{children}</HeaderCollapseContext.Provider>
}

export function useIntraopHeaderScroll(): Pick<HeaderCollapseContextValue, "onScroll" | "scrollEventThrottle"> {
  const context = useContext(HeaderCollapseContext)
  if (!context) return { onScroll: () => undefined, scrollEventThrottle: 16 }
  return context
}

export function useIntraopHeaderCollapse() {
  const context = useContext(HeaderCollapseContext)
  if (!context) throw new Error("useIntraopHeaderCollapse must be used inside IntraopHeaderCollapseProvider")
  return context
}
