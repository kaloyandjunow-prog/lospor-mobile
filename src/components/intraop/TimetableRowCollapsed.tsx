import { hasAnyVitalValue } from "@/lib/intraop-vital-entry"
import { View, Text, TouchableOpacity } from "react-native"
import type { ReactNode } from "react"
import { useShade, withAlpha } from "@/theme/colors"
import { LabDrawPill, mergeRowLabDraws } from "@/components/intraop/LabDrawCell"
import type { IntraopLabDraw } from "@lospor/core/labs"
import { formatDateHHMM } from "@/lib/intraop-projection"
import type { RowSummary } from "@/lib/intraop-running"
import { ENTRY_BOX, entryLines, ROW_LINE_HEIGHT, ROW_TOP_PADDING, rowReadings, rowTextLines } from "@/lib/intraop-row-text"
import type { ItemSaveState } from "@lospor/core/intraop-save-state"
import type { VitalsEntry } from "@/components/IntraopTimetable"
import { SaveStateBadge } from "./SaveStateMarks"
import type { ChartGlowMark } from "@/lib/case-activity-context"

/**
 * A closed row of the vertical timetable: time, spine and dot, the priority summary, and at the side what runs.
 * Moved verbatim out of TimetableRow (10.13.0) so the new layout draws the same row with its own strips.
 */
export function TimetableRowCollapsed({ col, t, rowHeight, isNow, isQuarter, nowSlotPercent, vital, summary, wideWidth, labDraws, rowState, strips, onExpand, glow }: {
  col: number
  t: Date
  rowHeight: number
  isNow: boolean
  isQuarter: boolean
  nowSlotPercent: number
  vital?: VitalsEntry
  summary: RowSummary
  /** Tapped wide (10.20.0): the room for the words, which name everything entered; the height was worked out from the same number. */
  wideWidth?: number
  labDraws?: IntraopLabDraw[]
  rowState: ItemSaveState | null
  /** What runs, at the row's right edge. */
  strips: ReactNode
  onExpand: (col: number) => void
  /** Another person just entered or changed something in this row (10.15.0): their colour and initials. */
  glow?: ChartGlowMark | null
}) {
  const shade = useShade()
  const full = wideWidth !== undefined ? summary.full : undefined
  const { criticalParts, normalParts } = full ?? summary
  const { drugParts } = summary
  const hasCritical = criticalParts.length > 0
  const linesOf = (text: string) => full ? rowTextLines(text, wideWidth!) : 1
  // The now line runs behind the words of its row, and stops at them: it must be seen without striking out a reading.
  const overLine = isNow ? { alignSelf: "flex-start" as const, maxWidth: "100%" as const, backgroundColor: shade("#090b0d"), paddingRight: 4 } : null

  // A row holding other entries comes with an empty reading: the dot is for one with a number in it.
  const read = !!vital && hasAnyVitalValue(vital)
  return (
    <TouchableOpacity accessibilityRole="button"
      testID={isNow ? "timetable-row-now" : `timetable-row-${col}`}
      activeOpacity={0.75}
      onPress={() => onExpand(col)}
      style={{
        // Wide, its height is the one it is being opened or folded to (IntraopCalmTimetable).
        height: full ? "100%" : rowHeight,
        flexDirection: "row",
        alignItems: "stretch",
        position: "relative",
        borderBottomWidth: 1,
        borderBottomColor: isNow ? shade("#f9731633") : isQuarter ? shade("#1e2d40") : shade("#0f1826"),
        backgroundColor: isNow ? shade("#090b0d") : "transparent",
      }}
    >
      {glow ? (
        <View pointerEvents="none" testID={`timetable-row-glow-${col}`} accessibilityLabel={glow.name} style={{
          position: "absolute", left: 2, right: 2, top: 1, bottom: 1, zIndex: 15,
          borderWidth: 2, borderColor: glow.colour, borderRadius: 8,
          backgroundColor: withAlpha(glow.colour, "14"), boxShadow: `0 0 14px ${withAlpha(glow.colour, "66")}`,
          alignItems: "flex-end", justifyContent: "center", paddingRight: 6,
        }}>
          <View style={{ backgroundColor: glow.colour, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 }}>
            <Text style={{ color: shade("#090b0d"), fontSize: 12, fontWeight: "900" }}>{glow.initials}</Text>
          </View>
        </View>
      ) : null}
      {/* Now, at its exact place within this row, across the whole screen and behind everything in it (10.20.0) */}
      {isNow && (
        <View
          pointerEvents="none"
          testID="timetable-now-line"
          style={{
            position: "absolute", left: 0, right: 0,
            top: full ? `${nowSlotPercent}%` : (nowSlotPercent / 100) * rowHeight - 1,
            height: 2,
            backgroundColor: shade("#f97316"),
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
          backgroundColor: overLine?.backgroundColor,
        }}>
          {formatDateHHMM(t)}
        </Text>
      </View>

      {/* Timeline spine + dot */}
      <View style={{ width: 18, alignItems: "center" }}>
        <View style={{ position: "absolute", top: 0, bottom: 0, width: 1.5, backgroundColor: shade("#1a2540") }} />
        <View style={{
          ...(full ? { position: "absolute" as const, top: "50%" as const, marginTop: -4 } : { marginTop: rowHeight / 2 - 4 }),
          width: read ? 9 : 6,
          height: read ? 9 : 6,
          borderRadius: 8,
          backgroundColor: hasCritical ? shade("#ef4444") : read ? shade("#22c55e") : isQuarter ? shade("#2d3e55") : shade("#151f30"),
          borderWidth: isNow ? 2 : 0,
          borderColor: shade("#f97316"),
        }} />
      </View>

      {/* Content — priority summary */}
      <View style={{ flex: 1, justifyContent: full ? "flex-start" : "center", paddingTop: full ? ROW_TOP_PADDING : 0, paddingLeft: 6, paddingRight: 4 }}>
        {hasCritical && (
          <Text style={{
            color: shade("#ef4444"), fontSize: 12, fontWeight: "800",
            fontVariant: ["tabular-nums"], lineHeight: full ? ROW_LINE_HEIGHT : 16, ...overLine,
          }} numberOfLines={linesOf(rowReadings(criticalParts))}>
            {rowReadings(criticalParts)}
          </Text>
        )}
        {normalParts.length > 0 && (
          <Text style={{
            color: hasCritical ? shade("#64748b") : shade("#94a3b8"),
            fontSize: 12,
            fontVariant: ["tabular-nums"],
            lineHeight: full ? ROW_LINE_HEIGHT : hasCritical ? 14 : 16,
            ...overLine,
          }} numberOfLines={linesOf(rowReadings(normalParts))}>
            {rowReadings(normalParts)}
          </Text>
        )}
        {full?.entries.map((entry, index) => (
          // The same list, order and colours as the panel a second tap opens; solid under its tint, so the now line stops at it.
          <View key={index} testID="timetable-row-wide-entry" style={{ marginTop: ENTRY_BOX.gap, borderRadius: 5, overflow: "hidden", backgroundColor: shade("#090b0d") }}>
            <Text style={{
              color: shade("#e2e8f0"), fontSize: 12, lineHeight: ROW_LINE_HEIGHT, paddingVertical: ENTRY_BOX.padding, paddingHorizontal: ENTRY_BOX.inset,
              backgroundColor: withAlpha(shade(entry.color), "1f"), borderLeftWidth: ENTRY_BOX.stripe, borderLeftColor: shade(entry.color),
            }} numberOfLines={entryLines(entry.text, wideWidth!)}>
              {entry.text}
            </Text>
          </View>
        ))}
        {!full && drugParts.length > 0 && (
          <Text style={{ color: shade("#4a5c6e"), fontSize: 12, lineHeight: 13, ...overLine }} numberOfLines={1}>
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
