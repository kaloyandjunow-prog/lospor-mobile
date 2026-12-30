import { memo, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { Animated, FlatList, Platform, Text, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from "react-native"
import type { IntraopLabDraw } from "@lospor/core/labs"
import { eventsSaveState } from "@lospor/core/intraop-save-state"
import { formatMessage } from "@/i18n/locale"
import { TIMETABLE_VIEWABILITY, timetableVisibleRows } from "@/lib/timetable-visible-rows"
import { usePreferences } from "@/lib/preferences-context"
import { useChartSaveState } from "@/lib/use-case-save-state"
import { rowGlowOf, useChartGlow } from "@/lib/case-activity-context"
import { formatDateHHMM, timeAtCol } from "@/lib/intraop-projection"
import { calmFolds, calmPhaseAt, calmRowHeights, calmRowOffsets, CALM_FOLD_HEIGHT, type CalmLane } from "@/lib/intraop-calm"
import type { LogEvent } from "@/lib/intraop-log-event"
import type { RunningItem } from "@/lib/intraop-running"
import type { VitalsGridVisibility } from "@/lib/vitals-grid"
import { useShade } from "@/theme/colors"
import { CalmLaneNames, CalmSpread, CalmStrips, calmStripsWidth } from "./CalmLanes"
import { useWideRow } from "@/lib/use-wide-row"
import { hasRowWords, rowTextWidth, wideRowHeight } from "@/lib/intraop-row-text"
import { CalmRowPanel } from "./CalmRowPanel"
import { sidewaysView } from "@/lib/sideways-view"
import { IntraopLaneView, type LaneRowData } from "./IntraopLaneView"
import type { QuickAddAction } from "./TimetableRow"
import { TimetableRowCollapsed } from "./TimetableRowCollapsed"

type Props = {
  screenWidth: number
  chartRows: number[]
  rowHeight: number
  chartStart: Date
  currentCol: number
  nowSlotPercent: number
  rows: ReadonlyMap<number, LaneRowData>
  runningByCol: ReadonlyMap<number, readonly RunningItem[]>
  lanes: CalmLane[]
  labDrawsByCol: ReadonlyMap<number, IntraopLabDraw[]>
  listRef: RefObject<FlatList<number> | null>
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  scrollEventThrottle: number
  expandedRow: number | null
  onSetExpandedRow: (row: number | null) => void
  log?: LogEvent[]
  eventText: (event: LogEvent) => string
  stoppedForExpanded?: Array<{ id: string; label: string; color: string; at: string }>
  gasRunning: boolean
  isWatching: boolean
  onQuickAdd: (col: number, action: QuickAddAction) => void
  onOpenRunning?: (item: RunningItem, col: number) => void
  onOpenEvent?: (event: LogEvent) => void
  onOpenStopped?: (id: string, col: number, title?: string) => void
  onOpenLabs?: (takenAt: string) => void
  /** The case's monitors, for the vitals grid of the sideways view. */
  vitalVisibility: VitalsGridVisibility
}

/**
 * The timetable of the new layout (10.13.0): the same rows as the classic one, with named strips in fixed lanes,
 * empty stretches before now folded into one line, and a tapped row opened as a panel from below instead of in
 * place. Every row keeps its index, so "Now" and the five-minute follow scroll exactly as they do in the classic.
 */
export function IntraopCalmTimetable(props: Props) {
  const {
    screenWidth, chartRows, rowHeight, chartStart, currentCol, nowSlotPercent, rows, runningByCol, lanes, labDrawsByCol,
    listRef, onScroll, scrollEventThrottle, expandedRow, onSetExpandedRow, log, eventText, stoppedForExpanded, gasRunning,
    isWatching, onQuickAdd, onOpenRunning, onOpenEvent, onOpenStopped, onOpenLabs, vitalVisibility,
  } = props
  // The strips and their names say what runs; a fluid given as a bolus has its lane only in the sideways view.
  const strips = useMemo(() => lanes.filter(lane => !lane.bolus), [lanes])
  const editVitals = useCallback((col: number) => onQuickAdd(col, "vital"), [onQuickAdd])
  // Leaving the timetable (another tab, another screen) leaves the sideways view too.
  useEffect(() => () => sidewaysView.close(), [])
  const [unfolded, setUnfolded] = useState<ReadonlySet<number>>(() => new Set())
  const folds = useMemo(() => calmFolds(
    chartRows,
    col => {
      // Empty is what the row shows: an empty vitals record (the chart keeps one for every column) is not a reading.
      const data = rows.get(col)
      if (!data) return true
      const { criticalParts, normalParts, drugParts } = data.summary
      return data.rowEvents.length === 0 && criticalParts.length + normalParts.length + drugParts.length === 0 && !labDrawsByCol.get(col)?.length
        && !data.running.some(item => item.planned || item.plannedStop || item.plannedChange || item.stopUnconfirmed)
    },
    currentCol,
    unfolded,
  ), [chartRows, currentCol, labDrawsByCol, rows, unfolded])
  // 10.20.0: a first tap opens the row wide, with everything entered in it and the strips spread; a second one opens its panel.
  const scrollListTo = useCallback((offset: number) => listRef.current?.scrollToOffset({ offset, animated: false }), [listRef])
  const { wide: wideRow, folding, height: wideHeight, foldingHeight, open: openWide, fold: foldWide, resize, scrolled: foldByScroll, extra: wideExtra } = useWideRow(rowHeight, scrollListTo)
  const textWidth = rowTextWidth(screenWidth, calmStripsWidth(strips.length))
  const fullHeight = useCallback((col: number) => {
    const data = rows.get(col)
    return data ? wideRowHeight(rowHeight, data.summary, textWidth, !!labDrawsByCol.get(col)?.length) : rowHeight
  }, [labDrawsByCol, rowHeight, rows, textWidth])
  const wideFull = wideRow !== null ? fullHeight(wideRow) : rowHeight
  useEffect(() => { if (wideRow !== null) resize(wideFull) }, [resize, wideFull, wideRow])
  const heights = useMemo(() => calmRowHeights(chartRows, col => col === wideRow ? wideFull : rowHeight, folds), [chartRows, folds, rowHeight, wideFull, wideRow])
  const tapRow = useCallback((col: number) => {
    // A tap on another row only folds the wide one; the next tap opens what it lands on.
    if (wideRow !== null && col !== wideRow) { foldWide(); return }
    const data = rows.get(col)
    if (col === wideRow || !data || !hasRowWords(data.summary, !!labDrawsByCol.get(col)?.length)) onSetExpandedRow(col)
    else openWide(col, fullHeight(col))
  }, [foldWide, fullHeight, labDrawsByCol, onSetExpandedRow, openWide, rows, wideRow])
  const offsets = useMemo(() => calmRowOffsets(heights), [heights])
  const foldOf = useMemo(() => {
    const byCol = new Map<number, { start: number; end: number }>()
    for (const [start, end] of folds) for (let col = start; col <= end; col++) byCol.set(col, { start, end })
    return byCol
  }, [folds])
  const names = useLaneNamesWhileMoving(wideRow !== null)
  const scrolled = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    names.show()
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
    // The header folds only over a list long enough to stay scrolled. It is told the length without the wide row, or it
    // would fold for a list that is about to shorten under it, and spring open again.
    onScroll({ ...event, nativeEvent: { ...event.nativeEvent, contentOffset, layoutMeasurement, contentSize: contentSize && { width: contentSize.width, height: contentSize.height - wideExtra() } } })
    foldByScroll(contentOffset.y, layoutMeasurement?.height ?? 0, wideRow !== null ? offsets[chartRows.indexOf(wideRow)] ?? 0 : 0)
  }, [chartRows, foldByScroll, names, offsets, onScroll, wideExtra, wideRow])
  const unfold = useCallback((start: number) => setUnfolded(open => new Set([...open, start])), [])

  const renderRow = useCallback(({ item: col }: { item: number }) => {
    const fold = foldOf.get(col)
    if (fold && fold.start !== col) return <View style={{ height: 0 }} />
    const data = rows.get(col)
    if (fold) return <CalmFoldLine from={timeAtCol(chartStart, fold.start)} to={timeAtCol(chartStart, fold.end + 1)} lanes={strips} running={data?.running ?? []} onPress={() => unfold(fold.start)} />
    if (!data) return <View style={{ height: rowHeight }} />
    const moving = col === wideRow ? wideHeight : col === folding ? foldingHeight : null
    const row = (
      <CalmRow col={col} chartStart={chartStart} rowHeight={rowHeight} wideWidth={moving ? textWidth : undefined} isNow={col === currentCol} nowSlotPercent={nowSlotPercent}
        data={data} labDraws={labDrawsByCol.get(col)} lanes={strips} onExpand={tapRow} />
    )
    return moving ? <Animated.View testID="calm-row-wide" style={{ height: moving, overflow: "hidden" }}>{row}</Animated.View> : row
  }, [chartStart, currentCol, foldOf, folding, foldingHeight, labDrawsByCol, strips, nowSlotPercent, rowHeight, rows, tapRow, textWidth, unfold, wideHeight, wideRow])

  const opened = expandedRow !== null ? rows.get(expandedRow) : undefined
  const close = useCallback(() => { foldWide(); onSetExpandedRow(null) }, [foldWide, onSetExpandedRow])

  return (
    <>
      <CalmSpread.Provider value={names.open}>
      <View style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={chartRows}
          keyExtractor={col => String(col)}
          // The browser must not move the list on its own when a row above changes its height: the header follows that position.
          style={[{ flex: 1 }, Platform.OS === "web" ? { width: screenWidth, overflowAnchor: "none" } as ViewStyle : null]}
          contentContainerStyle={Platform.OS === "web" ? { width: screenWidth } : undefined}
          getItemLayout={(_data, index) => ({ length: heights[index] ?? rowHeight, offset: offsets[index] ?? rowHeight * index, index })}
          initialNumToRender={12}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={50}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== "web"}
          onScroll={scrolled}
          scrollEventThrottle={scrollEventThrottle}
          onScrollToIndexFailed={info => {
            setTimeout(() => listRef.current?.scrollToIndex({ index: info.highestMeasuredFrameIndex, animated: false }), 100)
          }}
          renderItem={renderRow}
          onViewableItemsChanged={timetableVisibleRows.onChange}
          viewabilityConfig={TIMETABLE_VIEWABILITY}
        />
        <CalmLaneNames lanes={strips} open={names.open} />
      </View>
      </CalmSpread.Provider>
      {expandedRow !== null && opened ? (
        <CalmRowPanel
          col={expandedRow}
          chartStart={chartStart}
          phase={calmPhaseAt(log ?? [], timeAtCol(chartStart, expandedRow + 1).getTime() - 1)}
          summary={opened.summary}
          hasVital={!!opened.vital}
          rowEvents={opened.rowEvents}
          running={opened.running}
          labDraws={labDrawsByCol.get(expandedRow)}
          stopped={stoppedForExpanded}
          gasRunning={gasRunning}
          labelOf={eventText}
          onClose={close}
          onQuickAdd={isWatching ? undefined : onQuickAdd}
          onOpenRunning={onOpenRunning}
          onOpenEvent={onOpenEvent}
          onOpenStopped={onOpenStopped}
          onOpenLabs={onOpenLabs}
        />
      ) : null}
      <IntraopLaneView
        chartRows={chartRows}
        chartStart={chartStart}
        currentCol={currentCol}
        nowSlotPercent={nowSlotPercent}
        rows={rows}
        runningByCol={runningByCol}
        lanes={lanes}
        onOpenRunning={onOpenRunning}
        onOpenRow={onSetExpandedRow}
        vitalVisibility={vitalVisibility}
        onEditVitals={isWatching ? undefined : editVitals}
      />
    </>
  )
}

const NAMES_HOLD_MS = 1500

/** The strips: spread out with their names while the table moves, and on first sight so it is known they exist; packed again 1.5 s after. */
function useLaneNamesWhileMoving(held: boolean) {
  const open = useRef(new Animated.Value(0)).current
  const shown = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const show = useCallback(() => {
    if (!shown.current) {
      shown.current = true
      Animated.timing(open, { toValue: 1, duration: 220, useNativeDriver: false }).start()
    }
    if (timer.current) clearTimeout(timer.current)
    if (held) return
    timer.current = setTimeout(() => {
      shown.current = false
      Animated.timing(open, { toValue: 0, duration: 350, useNativeDriver: false }).start()
    }, NAMES_HOLD_MS)
  }, [held, open])
  useEffect(() => {
    show()
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [show])
  return useMemo(() => ({ open, show }), [open, show])
}

const CalmRow = memo(function CalmRow({ col, chartStart, rowHeight, wideWidth, isNow, nowSlotPercent, data, labDraws, lanes, onExpand }: {
  col: number
  chartStart: Date
  rowHeight: number
  wideWidth?: number
  isNow: boolean
  nowSlotPercent: number
  data: LaneRowData
  labDraws?: IntraopLabDraw[]
  lanes: CalmLane[]
  onExpand: (col: number) => void
}) {
  // The row's save state, as the classic row works it out: its entries, its running items' events and its draws.
  const saveInput = useChartSaveState()
  const labsQueued = (labDraws?.length ?? 0) > 0 && saveInput.queuedSections.includes("intraop")
  const rowIds = [...data.rowEvents.map(event => event.id), ...data.running.flatMap(item => item.eventIds ?? [])]
  const rowState = eventsSaveState(rowIds, saveInput) ?? (labsQueued ? "queued" : null)
  // Editing cues (10.15.0): something here another person just entered or changed.
  const glow = rowGlowOf(rowIds, useChartGlow())
  return (
    <TimetableRowCollapsed col={col} t={timeAtCol(chartStart, col)} rowHeight={rowHeight} isNow={isNow} isQuarter={col % 3 === 0}
      nowSlotPercent={nowSlotPercent} vital={data.vital} summary={data.summary} wideWidth={wideWidth} labDraws={labDraws} rowState={rowState}
      strips={<CalmStrips lanes={lanes} running={data.running} />} onExpand={onExpand} glow={glow} />
  )
})

function CalmFoldLine({ from, to, lanes, running, onPress }: { from: Date; to: Date; lanes: CalmLane[]; running: RunningItem[]; onPress: () => void }) {
  const shade = useShade()
  const { tc } = usePreferences()
  return (
    <TouchableOpacity accessibilityRole="button" testID="calm-fold" activeOpacity={0.7} onPress={onPress} style={{
      height: CALM_FOLD_HEIGHT, flexDirection: "row", alignItems: "stretch", borderBottomWidth: 1, borderBottomColor: shade("#1e2d40"),
      backgroundColor: shade("#0b1119"),
    }}>
      <Text style={{ flex: 1, alignSelf: "center", paddingLeft: 16, color: shade("#64748b"), fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
        {formatMessage(tc("calmFold"), { from: formatDateHHMM(from), to: formatDateHHMM(to) })} ▾
      </Text>
      <CalmStrips lanes={lanes} running={running} />
    </TouchableOpacity>
  )
}
