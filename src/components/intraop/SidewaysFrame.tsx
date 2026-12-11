import { createContext, useContext, type ReactNode } from "react"
import { View, useWindowDimensions } from "react-native"
import { useSidewaysTurn } from "@/lib/sideways-view"

/** The size a sideways surface is laid out in: the screen's long side across. */
/**
 * `turned`: drawn a quarter turn, so a drag along the content runs down the screen (`along` 1, turned clockwise for a
 * phone held top to the left) or up it (`along` -1, anticlockwise, top to the right).
 */
export const SidewaysSize = createContext<{ width: number; height: number; turned: boolean; along: 1 | -1 } | null>(null)

export function useSidewaysSize() {
  return useContext(SidewaysSize)
}

/**
 * Lays its content out across the screen's long side (10.13.0). On an upright screen it is drawn turned a quarter
 * clockwise, so it reads with the phone held sideways with its top to the left, or anticlockwise when it was turned
 * the other way (10.13.2); on a screen that is already
 * wider than tall it is drawn as it is. The app stays locked upright, so nothing else turns.
 */
export function SidewaysFrame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions()
  const way = useSidewaysTurn()
  const turn = height > width
  const across = turn ? height : width
  const down = turn ? width : height
  return (
    <SidewaysSize.Provider value={{ width: across, height: down, turned: turn, along: way }}>
      <View
        testID="sideways-frame"
        style={{
          position: "absolute",
          width: across,
          height: down,
          left: turn ? (width - height) / 2 : 0,
          top: turn ? (height - width) / 2 : 0,
          transform: turn ? [{ rotate: way === 1 ? "90deg" : "-90deg" }] : undefined,
        }}
      >
        {children}
      </View>
    </SidewaysSize.Provider>
  )
}
