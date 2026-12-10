import { View, Text, TouchableOpacity } from "react-native"
import type { ReactNode } from "react"
import { useShade } from "@/theme/colors"
import { LabDrawPill, mergeRowLabDraws } from "@/components/intraop/LabDrawCell"
import type { IntraopLabDraw } from "@lospor/core/labs"
import { formatDateHHMM } from "@/lib/intraop-projection"
import type { RowSummary } from "@/lib/intraop-running"
import type { ItemSaveState } from "@lospor/core/intraop-save-state"
import type { VitalsEntry } from "@/components/IntraopTimetable"
import { SaveStateBadge } from "./SaveStateMarks"

/**
 * A closed row of the vertical timetable: time, spine and dot, the priority summary, and at the side what runs.
 * Moved verbatim out of TimetableRow (10.13.0) so the new layout draws the same row with its own strips.
 */
export function TimetableRowCollapsed({ col, t, rowHeight, isNow, isQuarter, nowSlotPercent, vital, summary, labDraws, rowState, strips, onExpand }: {
  col: number
  t: Date
  rowHeight: number
  isNow: boolean
  isQuarter: boolean
  nowSlotPercent: number
  vital?: VitalsEntry
  summary: RowSummary
  labDraws?: IntraopLabDraw[]
  rowState: ItemSaveState | null
  /** What runs, at the row's right edge. */
  strips: ReactNode
  onExpand: (col: number) => void
}) {
  const shade = useShade()
  const { criticalParts, normalParts, drugParts, hasCritical } = summary

  return (
    <TouchableOpacity
      testID={isNow ? "timetable-row-now" : `timetable-row-${col}`}
      activeOpacity={0.75}
      onPress={() => onExpand(col)}
      style={{
        height: rowHeight,
        flexDirection: "row",
        alignItems: "stretch",
        position: "relative",
        borderBottomWidth: 1,
        borderBottomColor: isNow ? shade("#f9731633") : isQuarter ? shade("#1e2d40") : shade("#0f1826"),
        backgroundColor: isNow ? "rgba(249,115,22,0.035)" : "transparent",
      }}
    >
      {/* Now line at exact fractional position within this row */}
      {isNow && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute", left: 0, right: 0,
            top: (nowSlotPercent / 100) * rowHeight - 1,
            height: 2,
            backgroundColor: shade("#f97316"),
            zIndex: 20,
            boxShadow: "0 0 10px rgba(249,115,22,0.85)",
          }}
        />
      )}

      {/* Time label */}
      <View style={{ width: 54, alignItems: "flex-end", paddingRight: 8, justifyContent: "center" }}>
        <Text style={{
          color: isNow ? shade("#fb923c") : isQuarter ? shade("#cbd5e1") : shade("#475569"),
          fontSize: 12,
          fontWeight: isNow || isQuarter ? "700" : "500",
          fontVariant: ["tabular-nums"],
        }}>
          {formatDateHHMM(t)}
        </Text>
      </View>

      {/* Timeline spine + dot */}
      <View style={{ width: 18, alignItems: "center" }}>
        <View style={{ position: "absolute", top: 0, bottom: 0, width: 1.5, backgroundColor: shade("#1a2540") }} />
        <View style={{
          marginTop: rowHeight / 2 - 4,
          width: vital ? 9 : 6,
          height: vital ? 9 : 6,
          borderRadius: 8,
          backgroundColor: hasCritical ? shade("#ef4444") : vital ? shade("#22c55e") : isQuarter ? shade("#2d3e55") : shade("#151f30"),
          borderWidth: isNow ? 2 : 0,
          borderColor: shade("#f97316"),
        }} />
      </View>

      {/* Content — priority summary */}
      <View style={{ flex: 1, justifyContent: "center", paddingLeft: 6, paddingRight: 4 }}>
        {hasCritical && (
          <Text style={{
            color: shade("#ef4444"), fontSize: 12, fontWeight: "800",
            fontVariant: ["tabular-nums"], lineHeight: 16,
          }} numberOfLines={1}>
            {criticalParts.join("  ")}
          </Text>
        )}
        {normalParts.length > 0 && (
          <Text style={{
            color: hasCritical ? shade("#64748b") : shade("#94a3b8"),
            fontSize: 12,
            fontVariant: ["tabular-nums"],
            lineHeight: hasCritical ? 14 : 16,
          }} numberOfLines={1}>
            {normalParts.join("  ")}
          </Text>
        )}
        {drugParts.length > 0 && (
          <Text style={{ color: shade("#4a5c6e"), fontSize: 12, lineHeight: 13 }} numberOfLines={1}>
            {drugParts.join("  ·  ")}
          </Text>
        )}
        {/* 10.8.0: what is planned shows as a dashed strip at the side, not as text here. */}
        <LabDrawPill count={mergeRowLabDraws(labDraws).count} />
        {rowState && <SaveStateBadge state={rowState} />}
      </View>

      {/* Running strips — full height, stacked from right edge inward. Not a control (10.8.0):
          they say something runs; the row is opened to work with it. Planned start and the
          way to a planned stop are dashed; a planned dose change is a dot on the strip. */}
      {strips}
    </TouchableOpacity>
  )
}
