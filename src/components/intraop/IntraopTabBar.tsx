import { memo, type RefObject, type MutableRefObject } from "react"
import { View, Text, TouchableOpacity, type ScrollViewInstance } from "react-native"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { INTRAOP_TAB_KEYS, type IntraopTab } from "@/lib/intraop-tabs"
import { useShade } from "@/theme/shade"
import { OverflowCueScrollView } from "./OverflowCueScrollView"

// Horizontal tab rail for the intraop screen. Presentational — markup moved
// verbatim from cases/intraop/[id].tsx. The parent owns the centering effect
// (it reads `layouts`), so the rail ref + per-tab layouts are passed in.
function IntraopTabBarComponent({ tab, onSelect, tc, screenWidth, railRef, layouts }: {
  tab: IntraopTab
  onSelect: (t: IntraopTab) => void
  tc: (key: ClinicalStringKey) => string
  screenWidth: number
  railRef: RefObject<ScrollViewInstance | null>
  layouts: MutableRefObject<Partial<Record<string, { x: number; width: number }>>>
}) {
  const shade = useShade()
  return (
    <View style={{ backgroundColor:shade("#0a0f1a"), borderBottomWidth:1, borderBottomColor:shade("#1e2d40") }}>
      <OverflowCueScrollView
        testID="intraop-tab-rail"
        horizontal
        scrollRef={railRef}
        edgeColor={shade("#0a0f1a")}
        cueColor={shade("#cbd5e1")}
        startLabel={tc("tabScrollPrevious")}
        endLabel={tc("tabScrollNext")}
        contentContainerStyle={{ flexDirection:"row", paddingHorizontal:Math.max(0, screenWidth / 2 - 48) }}>
        {INTRAOP_TAB_KEYS.map(t => {
          const label = t === "equipment" ? tc("tabEquipment")
            : t === "technique" ? tc("tabTechnique")
            : t === "timing" ? tc("tabTiming")
            : t === "position" ? tc("tabPosition")
            : t === "monitoring" ? tc("tabMonitoring")
            : t === "airway" ? tc("tabAirway")
            : t === "vascular" ? tc("tabVascular")
            : t === "premedication" ? tc("tabPremedication")
            : t === "log" ? tc("timetableLabel")
            : t === "fluids" ? tc("fluidStatusTab")
            : tc("eventLog")
          return (
          <TouchableOpacity accessibilityRole="button" key={t} onPress={() => onSelect(t)}
            onLayout={(e) => { layouts.current[t] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width } }}
            style={{ paddingHorizontal:16, paddingVertical:8, minHeight:44, alignItems:"center", justifyContent:"center",
              borderBottomWidth:2, borderBottomColor: tab===t ? shade("#3b82f6") : "transparent" }}>
            <Text style={{ color: tab===t ? shade("#3b82f6") : shade("#64748b"), fontSize:12, fontWeight:"700" }}>
              {label}
              {/* Technique and timing hold fields needed to finalise. */}
              {t === "technique" || t === "timing" ? <Text style={{ color:shade("#ef4444") }}> *</Text> : null}
            </Text>
          </TouchableOpacity>
          )
        })}
      </OverflowCueScrollView>
    </View>
  )
}

/**
 * Memoised, and the props are spread rather than passed as one object, so React
 * compares each of them instead of an object identity that changes every render.
 *
 * Worth doing because of what sits beside it: the header above shows a running
 * clock, so the chrome containing both re-renders once a second. Without this
 * the whole tab rail re-rendered at 1Hz for a clock it does not display, on top
 * of once per autosave. `onSelect` is a useCallback and the ref props are refs,
 * so the comparison actually holds.
 */
export const IntraopTabBar = memo(IntraopTabBarComponent)
