import { useState } from "react"
import { View, Text, TouchableOpacity } from "react-native"
import { usePreferences } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"
import { useIntraopHeaderScroll } from "../IntraopHeaderCollapse"
import { OverflowCueScrollView } from "../OverflowCueScrollView"

type PositionOption = { code: string; label: string; desc: string; color: string }

const PAD = 16
const GAP = 10
const TITLE = 34
/** Tile heights: never under a thumb's comfortable target, never so tall the grid looks empty. */
const TILE_MIN = 76
const TILE_MAX = 128

/**
 * The position grid (10.13.2): tiles share the whole width (two columns on a phone, three from 600 px), all one
 * height, grown to fill the screen up to TILE_MAX. What is left over goes above the grid, so the tiles sit at the
 * bottom, under the thumb, on a tall screen. It used to be three 30% tiles from the top, with a gap on the right.
 */
export function positionGrid(width: number, height: number, count: number) {
  const columns = width >= 600 ? 3 : 2
  const rows = Math.max(1, Math.ceil(count / columns))
  const tileW = Math.floor((width - PAD * 2 - GAP * (columns - 1)) / columns)
  const room = height - PAD * 2 - TITLE - GAP * (rows - 1)
  const tileH = Math.max(TILE_MIN, Math.min(TILE_MAX, Math.floor(room / rows)))
  return { columns, tileW, tileH }
}

export function PositionTab({ positions, setPositions, savePositions, fieldSaving, positionsList }: {
  positions: string[]
  setPositions: (next: string[]) => void
  savePositions: (next: string[]) => void
  fieldSaving: string | null
  positionsList: PositionOption[]
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  const { onScroll, scrollEventThrottle } = useIntraopHeaderScroll()
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const grid = size ? positionGrid(size.width, size.height, positionsList.length) : null
  return (
    <View style={{ flex:1 }} onLayout={event => {
      const { width, height } = event.nativeEvent.layout
      setSize(previous => previous && Math.abs(previous.width - width) < 1 && Math.abs(previous.height - height) < 1 ? previous : { width, height })
    }}>
    <OverflowCueScrollView style={{ flex:1 }} scrollViewStyle={{ flex:1 }} contentContainerStyle={{ flexGrow:1, justifyContent:"flex-end", padding:PAD }} onScroll={onScroll} scrollEventThrottle={scrollEventThrottle}>
      <Text style={{ color:shade("#94a3b8"), fontSize:12, fontWeight:"700", letterSpacing:1.2,
        textTransform:"uppercase", height:TITLE - 12, marginBottom:12 }}>
        {tc("patientPosition")} {fieldSaving === "positions" ? tc("savingParenthetical") : ""}
      </Text>
      <View testID="position-grid" style={{ flexDirection:"row", flexWrap:"wrap", gap:GAP }}>
        {positionsList.map(pos => {
          const sel = positions.includes(pos.code) || positions.includes(pos.label)
          return (
            <TouchableOpacity key={pos.code} onPress={() => {
              const isSelected = positions.includes(pos.code) || positions.includes(pos.label)
              const next = isSelected
                ? positions.filter(p => p !== pos.code && p !== pos.label)
                : [...positions.filter(p => p !== pos.code && p !== pos.label), pos.code]
              setPositions(next)
              savePositions(next)
            }} testID={`position-${pos.code}`} accessibilityRole="button" accessibilityState={{ selected: sel }} style={{
              width: grid ? grid.tileW : "47%", minHeight: grid ? grid.tileH : TILE_MIN, paddingHorizontal:10, paddingVertical:10, borderRadius:14,
              justifyContent:"center",
              backgroundColor: sel ? pos.color + "22" : shade("#111111"),
              borderWidth:1, borderColor: sel ? pos.color : shade("#1e2d40"),
              alignItems:"center",
            }}>
              <Text style={{ color: sel ? pos.color : shade("#cbd5e1"), fontSize:15, fontWeight:"700",
                textAlign:"center" }}>{pos.label}</Text>
              <Text style={{ color: sel ? pos.color + "cc" : shade("#64748b"), fontSize:13, marginTop:4,
                textAlign:"center" }}>{pos.desc}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </OverflowCueScrollView>
    </View>
  )
}
