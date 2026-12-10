import { createContext, useContext, type ReactNode } from "react"
import { View, useWindowDimensions } from "react-native"

/** The size a sideways surface is laid out in: the screen's long side across. */
/** `turned`: drawn a quarter turn clockwise, so a drag along the content runs down the screen. */
export const SidewaysSize = createContext<{ width: number; height: number; turned: boolean } | null>(null)

export function useSidewaysSize() {
  return useContext(SidewaysSize)
}

/**
 * Lays its content out across the screen's long side (10.13.0). On an upright screen it is drawn turned a quarter
 * clockwise, so it reads with the phone held sideways (top of the phone to the left); on a screen that is already
 * wider than tall it is drawn as it is. The app stays locked upright, so nothing else turns.
 */
export function SidewaysFrame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions()
  const turn = height > width
  const across = turn ? height : width
  const down = turn ? width : height
  return (
    <SidewaysSize.Provider value={{ width: across, height: down, turned: turn }}>
      <View
        testID="sideways-frame"
        style={{
          position: "absolute",
          width: across,
          height: down,
          left: turn ? (width - height) / 2 : 0,
          top: turn ? (height - width) / 2 : 0,
          transform: turn ? [{ rotate: "90deg" }] : undefined,
        }}
      >
        {children}
      </View>
    </SidewaysSize.Provider>
  )
}
