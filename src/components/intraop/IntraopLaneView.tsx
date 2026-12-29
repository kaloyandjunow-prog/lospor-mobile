import { useEffect, useMemo, useRef, useState } from "react"
import { Animated, Easing, PanResponder, Platform, Pressable, Text, TouchableOpacity, View } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { useShade } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import { formatDateHHMM, timeAtCol } from "@/lib/intraop-projection"
import { calmLaneBars, calmLaneScroll, clampLaneOffset, type CalmLane } from "@/lib/intraop-calm"
import { sidewaysView, useSidewaysViewOpen } from "@/lib/sideways-view"
import type { LogEvent } from "@/lib/intraop-log-event"
import type { RowSummary, RunningItem } from "@/lib/intraop-running"
import type { VitalsEntry } from "@/components/IntraopTimetable"
import { vitalsGridDueRange, vitalsGridSigns, type VitalsGridVisibility } from "@/lib/vitals-grid"
import { SidewaysFrame, useSidewaysSize } from "./SidewaysFrame"
import { VitalsGrid, VitalsGridLabels } from "./VitalsGrid"

export type LaneRowData = { vital: VitalsEntry | undefined; rowEvents: LogEvent[]; running: RunningItem[]; summary: RowSummary }

type Props = {
  chartRows: number[]
  chartStart: Date
  currentCol: number
  nowSlotPercent: number
  rows: ReadonlyMap<number, LaneRowData>
  runningByCol: ReadonlyMap<number, readonly RunningItem[]>
  lanes: CalmLane[]
  /** A bar's menu at the tapped column; absent on a watching screen. */
  onOpenRunning?: (item: RunningItem, col: number) => void
  /** A column's entries: back upright, with that row opened. */
  onOpenRow: (col: number) => void
  /** Which monitors the case has on, for the rows of the vitals grid. */
  vitalVisibility: VitalsGridVisibility
  /** A column's vitals: back upright, with them open to edit; absent on a watching screen. */
  onEditVitals?: (col: number) => void
}

const LABEL_W = 136
const TOP_BAR = 48
const AXIS = 22
/** Room for a bolus's words beside its five-minute bar. */
const BOLUS_TEXT_W = 110

/** A vitals grid row: tall enough to read at a glance, short enough to leave the lanes room. */
const GRID_ROW_MAX = 22
const GRID_ROW_MIN = 14
/** A lane keeps room for its dose in 12 px type; up to four lanes are kept that room before the grid shrinks. */
const LANE_MIN = 24
const MARKS = 26

/**
 * The sideways view of the new layout (10.13.0): every continuous item as a bar over time, the now line through all
 * of them, the vitals as a grid of five-minute cells (10.17.0) and the entries above. Drawn across the screen's long side, so it is read with the
 * phone turned; the app itself stays upright. Dragging along it scrolls the time (handled here, not by the browser,
 * whose scrolling does not follow a turned drawing); "Now" brings now back. A bar opens its menu at the column
 * tapped; a mark opens that row upright. Nothing is added here: entry stays on the upright screen.
 */
export function IntraopLaneView(props: Props) {
  const open = useSidewaysViewOpen()
  if (!open) return null
  return (
    <Modal visible transparent animationType="fade" onRequestClose={sidewaysView.close}>
      <LaneViewBackdrop />
      <SidewaysFrame>
        <LaneViewBody {...props} />
      </SidewaysFrame>
    </Modal>
  )
}

function LaneViewBackdrop() {
  const shade = useShade()
  return <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: shade("#090B0D") }} />
}

function LaneViewBody({ chartRows, chartStart, currentCol, nowSlotPercent, rows, runningByCol, lanes, onOpenRunning, onOpenRow, vitalVisibility, onEditVitals }: Props) {
  const shade = useShade()
  const { tc } = usePreferences()
  const size = useSidewaysSize() ?? { width: 844, height: 390, turned: false, along: 1 as const }
  const first = chartRows[0] ?? 0
  const anchor = currentCol >= 0 ? currentCol : chartRows[chartRows.length - 1] ?? 0
  const viewW = size.width - LABEL_W
  const { colW, min, initial } = calmLaneScroll(chartRows.length, viewW, anchor - first)
  const x = (col: number) => (col - first) * colW
  const contentW = Math.max(viewW, chartRows.length * colW)
  const bars = useMemo(() => calmLaneBars(chartRows, runningByCol, lanes).filter(bar => bar.segments.length > 0), [chartRows, lanes, runningByCol])
  const vitalAt = useMemo(() => (col: number) => rows.get(col)?.vital, [rows])
  const signs = useMemo(() => vitalsGridSigns(vitalVisibility, Array.from(rows.values(), row => row.vital)), [rows, vitalVisibility])
  const due = useMemo(() => vitalsGridDueRange(chartRows, vitalAt, currentCol), [chartRows, currentCol, vitalAt])
  const gridRoom = size.height - TOP_BAR - AXIS - MARKS - 8 - Math.min(bars.length, 4) * LANE_MIN
  const gridRowH = Math.max(GRID_ROW_MIN, Math.min(GRID_ROW_MAX, Math.floor(gridRoom / signs.length)))
  const gridH = gridRowH * signs.length
  const lanesHeight = size.height - TOP_BAR - AXIS - gridH - MARKS - 8
  const laneH = bars.length > 0 ? Math.max(LANE_MIN, Math.min(36, Math.floor(lanesHeight / bars.length))) : 0
  const latest = useMemo(() => {
    for (let col = anchor; col >= first; col--) { const vital = rows.get(col)?.vital; if (vital?.systolic != null || vital?.heartRate != null) return { vital, critical: rows.get(col)?.summary.hasCritical } }
    return null
  }, [anchor, first, rows])

  // The drag: the content follows the finger along the long side, and runs on a little when let go.
  const offset = useRef(new Animated.Value(initial)).current
  const current = useRef(initial)
  const limits = useRef({ min, initial, turned: size.turned, along: size.along })
  limits.current = { min, initial, turned: size.turned, along: size.along }
  const [away, setAway] = useState(false)
  const colWRef = useRef(colW)
  colWRef.current = colW
  // Where the content rests, kept here rather than read back from the animation.
  const awayRef = useRef(false)
  const settle = useRef((value: number) => {
    current.current = value
    awayRef.current = Math.abs(value - limits.current.initial) > colWRef.current
    setAway(awayRef.current)
  }).current
  const glide = useRef((to: number, duration: number) => {
    Animated.timing(offset, { toValue: to, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
    settle(to)
  }).current
  // The screen changed size: start again from now.
  useEffect(() => { offset.setValue(limits.current.initial); settle(limits.current.initial) }, [size.width, size.height, offset, settle])
  // Now moved on (a new five-minute column): followed only while the view is at now, never while earlier lanes are read.
  useEffect(() => { if (awayRef.current) return; offset.setValue(initial); settle(initial) }, [initial, offset, settle])
  const pan = useMemo(() => {
    let start = 0
    const along = (g: { dx: number; dy: number }) => limits.current.turned ? g.dy * limits.current.along : g.dx
    const across = (g: { dx: number; dy: number }) => limits.current.turned ? g.dx : g.dy
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(along(g)) > 8 && Math.abs(along(g)) > Math.abs(across(g)),
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(along(g)) > 8 && Math.abs(along(g)) > Math.abs(across(g)),
      onPanResponderGrant: () => {
        // Caught mid-glide: from where it is now.
        offset.stopAnimation(value => { if (typeof value === "number") current.current = value })
        start = current.current
      },
      onPanResponderMove: (_, g) => {
        const value = clampLaneOffset(start + along(g), limits.current.min)
        offset.setValue(value)
        current.current = value
      },
      onPanResponderRelease: (_, g) => {
        const velocity = limits.current.turned ? g.vy * limits.current.along : g.vx
        glide(clampLaneOffset(current.current + velocity * 220, limits.current.min), 320)
      },
    })
  }, [glide, offset])
  const backToNow = () => glide(limits.current.initial, 360)

  // On a phone app the menu is the system's own, drawn upright: the view steps aside first.
  const openBar = (item: RunningItem, col: number) => {
    if (Platform.OS !== "web") sidewaysView.close()
    onOpenRunning?.(item, col)
  }
  const openRow = (col: number) => { sidewaysView.close(); onOpenRow(col) }
  const editVitals = onEditVitals ? (col: number) => { sidewaysView.close(); onEditVitals(col) } : undefined
  const labelShift = (left: number, width: number) => {
    const most = Math.max(0, width - 60)
    return most === 0 ? 0 : offset.interpolate({ inputRange: [-(left + most), -left], outputRange: [most, 0], extrapolate: "clamp" })
  }
  const nowX = currentCol >= first ? x(currentCol) + (nowSlotPercent / 100) * colW : null

  return (
    <View testID="intraop-lane-view" style={{ flex: 1, backgroundColor: shade("#090B0D") }}>
      <View style={{ height: TOP_BAR, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 14, backgroundColor: shade("#101418"), borderBottomWidth: 1, borderBottomColor: shade("#2A343B") }}>
        <Text style={{ color: shade("#4DA3FF"), fontSize: 12, fontWeight: "800" }}>{tc("calmLanesTitle")}</Text>
        <Text numberOfLines={1} style={{ flex: 1, color: latest?.critical ? shade("#ef4444") : shade("#94a3b8"), fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          {latest ? [latest.vital.systolic != null ? `${latest.vital.systolic}/${latest.vital.diastolic ?? "–"}` : null, latest.vital.heartRate != null ? `♥ ${latest.vital.heartRate}` : null, latest.vital.spO2 != null ? `SpO₂ ${latest.vital.spO2}%` : null].filter(Boolean).join("   ") : ""}
        </Text>
        {away ? (
          <TouchableOpacity accessibilityRole="button" testID="lanes-now" onPress={backToNow}
            style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: 10, justifyContent: "center", borderWidth: 1, borderColor: shade("#f9731655") }}>
            <Text style={{ color: shade("#fb923c"), fontSize: 13, fontWeight: "800" }}>{tc("calmNow")}</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity accessibilityRole="button" testID="lanes-close" accessibilityLabel={tc("calmClose")} onPress={sidewaysView.close} style={{ width: 48, height: TOP_BAR, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: shade("#A9B4BC"), fontSize: 22, fontWeight: "300" }}>✕</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1, flexDirection: "row" }}>
        {/* Names stay put while the time moves. */}
        <View style={{ width: LABEL_W, paddingTop: AXIS }}>
          <VitalsGridLabels signs={signs} rowH={gridRowH} />
          <Text testID="lanes-marks-label" numberOfLines={1} style={{ height: MARKS, lineHeight: MARKS, paddingLeft: 14, color: shade("#94a3b8"), fontSize: 12, fontWeight: "700" }}>{tc("calmLanesEntries")}</Text>
          {bars.map(({ lane }) => (
            <View key={lane.id} style={{ height: laneH, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 14, paddingRight: 6, borderBottomWidth: 1, borderBottomColor: shade("#141c26") }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: lane.color }} />
              <Text numberOfLines={laneH >= 30 ? 2 : 1} style={{ flex: 1, color: shade("#e2e8f0"), fontSize: 12, lineHeight: 14, fontWeight: "700" }}>{lane.bolus ? `${tc("fluidBolusMode")} ${lane.name}` : lane.name}</Text>
            </View>
          ))}
        </View>

        <View testID="lanes-scroll" style={{ flex: 1, overflow: "hidden", ...(Platform.OS === "web" ? { touchAction: "none" } as object : {}) }} {...pan.panHandlers}>
          <Animated.View style={{ width: contentW, flex: 1, transform: [{ translateX: offset }] }}>
            {/* Time every 15 minutes. */}
            <View style={{ height: AXIS }}>
              {chartRows.filter(col => col % 3 === 0).map(col => (
                <Text key={col} style={{ position: "absolute", left: x(col), top: 3, color: col === currentCol ? shade("#fb923c") : shade("#64748b"), fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                  {formatDateHHMM(timeAtCol(chartStart, col))}
                </Text>
              ))}
            </View>
            {/* Every sign per five minutes; a tap opens that column's vitals to edit. */}
            <VitalsGrid signs={signs} chartRows={chartRows} vitalAt={vitalAt} due={due} x={x} colW={colW} rowH={gridRowH} onEdit={editVitals} />
            {/* Entries per five minutes: a tap opens that row upright. */}
            <View style={{ height: MARKS }}>
              {chartRows.map(col => {
                const count = (rows.get(col)?.rowEvents ?? []).filter(event => event.type !== "vital" && event.type !== "prompt_answer").length
                if (count === 0) return null
                return (
                  <Pressable accessibilityRole="button" key={col} testID={`lanes-mark-${col}`} onPress={() => openRow(col)} hitSlop={8}
                    style={{ position: "absolute", left: x(col) + colW / 2 - 11, top: 2, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center",
                      backgroundColor: shade("#6366f133"), borderWidth: 1, borderColor: shade("#6366f1") }}>
                    <Text style={{ color: shade("#c7d2fe"), fontSize: 12, fontWeight: "800" }}>{count}</Text>
                  </Pressable>
                )
              })}
            </View>

            {bars.length === 0 ? (
              <Text style={{ marginTop: 24, width: viewW, textAlign: "center", color: shade("#64748b"), fontSize: 14 }}>{tc("calmLanesEmpty")}</Text>
            ) : bars.map(({ lane, segments }) => (
              <View key={lane.id} testID={`lane-${lane.id}`} style={{ height: laneH, borderBottomWidth: 1, borderBottomColor: shade("#141c26") }}>
                {segments.map(segment => (
                  <View key={segment.startCol} style={{
                    position: "absolute", top: 3, bottom: 3, left: x(segment.startCol), width: (segment.endCol - segment.startCol + 1) * colW - 1,
                    borderRadius: 6, flexDirection: "row", overflow: "hidden",
                    backgroundColor: lane.color + (segment.dashed ? "22" : "55"), borderWidth: 1, borderColor: lane.color, borderStyle: segment.dashed ? "dashed" : "solid",
                  }}>
                    {/* One target per column, so the menu opens at the five minutes tapped, as a cell does on the web. */}
                    {Array.from({ length: segment.endCol - segment.startCol + 1 }, (_, i) => segment.startCol + i).map(col => {
                      const item = (runningByCol.get(col) ?? []).find(candidate => candidate.id === lane.id) ?? segment.item
                      return <Pressable key={col} testID={`lane-cell-${lane.id}-${col}`} disabled={!onOpenRunning} onPress={() => openBar(item, col)} style={{ width: colW, alignSelf: "stretch" }} />
                    })}
                    {!lane.bolus && segment.dose && (segment.endCol - segment.startCol + 1) * colW > 44 ? (
                      // The dose stays in sight while its bar runs off to the left (10.19.2).
                      <Animated.View pointerEvents="none" style={{ transform: [{ translateX: labelShift(x(segment.startCol), (segment.endCol - segment.startCol + 1) * colW) }], position: "absolute", left: 6, top: 0, bottom: 0 }}><Text numberOfLines={1} style={{ lineHeight: laneH - 8, color: shade("#f8fafc"), fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                        {segment.dose}
                      </Text></Animated.View>
                    ) : null}
                  </View>
                ))}
                {/* A bolus is one column wide, too narrow for its volume: said beside the bar, where its lane is always empty. */}
                {lane.bolus ? segments.map(segment => {
                  const left = x(segment.startCol)
                  const right = x(segment.endCol + 1)
                  const after = right + BOLUS_TEXT_W <= contentW
                  return (
                    <Text key={segment.startCol} testID={`lane-bolus-${lane.id}`} numberOfLines={1} pointerEvents="none" style={{ position: "absolute", top: 3, lineHeight: laneH - 6, width: BOLUS_TEXT_W - 6, left: after ? right + 6 : left - BOLUS_TEXT_W, textAlign: after ? "left" : "right", color: shade("#f8fafc"), fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                      {`${tc("fluidBolusMode")} ${segment.dose.replace(/(\d)mL$/, "$1 mL")}`}
                    </Text>
                  )
                }) : null}
              </View>
            ))}

            {nowX !== null ? (
              <View pointerEvents="none" testID="lanes-now-line" style={{ position: "absolute", top: 0, bottom: 0, left: nowX, width: 2, backgroundColor: shade("#f97316"), boxShadow: "0 0 10px rgba(249,115,22,0.85)" }} />
            ) : null}
          </Animated.View>
        </View>
      </View>
    </View>
  )
}
