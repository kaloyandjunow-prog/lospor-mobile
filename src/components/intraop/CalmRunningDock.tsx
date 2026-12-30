import { useEffect, useRef } from "react"
import { ScrollView, Text, TouchableOpacity, View } from "react-native"
import { createGestureHandle } from "@/lib/gesture-lock"
import { useShade } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import type { RunningItem } from "@/lib/intraop-running"
import { StoppedMark } from "./TimetableRowParts"

/**
 * Under the tabs, everything that runs now, with its dose (10.13.0): read without scrolling the table. A chip
 * opens that item's menu at the now row, the same menu its card has in an opened row. "Lanes" opens the
 * sideways view. A finger on the chips scrolls only them, never the tabs (10.13.2): it holds the gesture, as a
 * slider does, so the tab swipe under it does not claim it.
 */
export function CalmRunningDock({ items, onOpen, onLanes }: {
  items: RunningItem[]
  /** Absent on a watching screen: the chips are then only read. */
  onOpen?: (item: RunningItem) => void
  onLanes?: () => void
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  const hold = useRef(createGestureHandle()).current
  useEffect(() => () => hold.end(), [hold])
  if (items.length === 0 && !onLanes) return null
  return (
    <View testID="calm-running-dock" style={{
      flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingLeft: 10,
      backgroundColor: shade("#070c14"), borderBottomWidth: 1, borderBottomColor: shade("#1e2d40"),
    }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}
        onTouchStart={hold.start} onTouchEnd={hold.end} onTouchCancel={hold.end} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
        {items.map(item => (
          <TouchableOpacity accessibilityRole="button"
            key={item.id}
            testID={`calm-dock-${item.id}`}
            disabled={!onOpen}
            activeOpacity={0.7}
            onPress={() => onOpen?.(item)}
            style={{
              minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 10, borderRadius: 10,
              backgroundColor: shade("#101418"), borderWidth: 1, borderColor: item.color + "55",
              borderStyle: item.projected || item.planned ? "dashed" : "solid", opacity: item.stopped ? 0.55 : 1,
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.color }} />
            <View>
              <Text numberOfLines={1} style={{ color: shade("#e2e8f0"), fontSize: 13, fontWeight: "800", maxWidth: 140 }}>{item.name ?? item.label}</Text>
              {item.dose ? <Text numberOfLines={1} style={{ color: shade("#94a3b8"), fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"], maxWidth: 140 }}>{item.dose}</Text> : null}
            </View>
            <StoppedMark item={item} />
            {item.stopUnconfirmed ? <Text style={{ color: shade("#fbbf24"), fontSize: 15, fontWeight: "900" }}>?</Text> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
      {onLanes ? (
        <TouchableOpacity accessibilityRole="button"
          testID="calm-open-lanes"
          accessibilityLabel={tc("calmLanesTitle")}
          onPress={onLanes}
          style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 10, marginRight: 8, borderRadius: 10, alignItems: "center", justifyContent: "center",
            backgroundColor: shade("#0f1828"), borderWidth: 1, borderColor: shade("#38bdf855") }}
        >
          <Text style={{ color: shade("#7dd3fc"), fontSize: 13, fontWeight: "800" }}>↻ {tc("calmLanes")}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}
