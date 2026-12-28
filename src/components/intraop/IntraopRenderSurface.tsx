import { memo, Profiler, useCallback, useEffect, useState } from "react"
import { Animated, View, type PanResponderInstance } from "react-native"

import { recordRenderPhases } from "@/lib/diagnostics"

import type { VitalsEntry } from "@/components/IntraopTimetable"
import { IntraopSheetsHost } from "@/components/intraop/IntraopSheetsHost"
import { IntraopTabContentHost } from "@/components/intraop/IntraopTabContentHost"
import {
  buildIntraopSheetsProps,
  type IntraopSheetsBuilderProps,
} from "@/components/intraop/buildIntraopSheetsProps"
import {
  buildIntraopTabContentProps,
  type IntraopTabContentBuilderProps,
} from "@/components/intraop/buildIntraopTabContentProps"
import type { LogEvent } from "@/lib/intraop-log-event"
import { preopAgeDays } from "@lospor/core/vital-questions"
import { buildRowSummary } from "@/lib/intraop-running"
import { rowEntryColor } from "./TimetableRowEntries"
import { fullRowText, rowEventText } from "@/lib/intraop-event-label"
import { usePreferences } from "@/lib/preferences-context"
import { useStableRenderModel } from "@/lib/use-stable-render-model"

const MemoizedIntraopTabContentHost = memo(IntraopTabContentHost)
const MemoizedIntraopSheetsHost = memo(IntraopSheetsHost)

type IntraopRenderSurfaceProps = IntraopTabContentBuilderProps
  & IntraopSheetsBuilderProps
  & { tabSwipeResponder: PanResponderInstance; tabMotion?: { slide: Animated.Value; fade: Animated.Value } }

export function IntraopRenderSurface(props: IntraopRenderSurfaceProps) {
  const { screenWidth, tabSwipeResponder, tabMotion, eventLabel } = props
  useFluidsTabTick(props.tab === "fluids" && !props.caseEnded)
  // Vital abbreviations in the reader’s language (АН / СЧ in Bulgarian).
  const { language, tc, cvpUnit } = usePreferences()
  // What is red depends on the age: 80/45 and 140/min are normal in an infant.
  const ageDays = preopAgeDays(props.preop ? { ageValue: props.preop.ageValue, ageUnit: props.preop.ageUnit, ageYears: props.preop.age, ageApproxDays: props.preop.ageApproxDays } : null)
  const logEventText = useCallback((event: LogEvent) => rowEventText(event, eventLabel(event).text, tc("fluidBolusMode")), [eventLabel, tc])
  const logBuildSummary = useCallback(
    (vital: VitalsEntry | undefined, rowEvents: LogEvent[]) => buildRowSummary(vital, rowEvents, logEventText, language, {
      ageDays, copiedTag: tc("autoFilledTag"), cvpUnit, colorOf: rowEntryColor,
      entryOf: event => fullRowText(event, logEventText(event), { started: tc("rowStartedTag"), planned: tc("ubItemPlanned") }),
    }),
    [ageDays, cvpUnit, language, logEventText, tc],
  )
  // Timed so a slow switch can be attributed to a specific step rather than to
  // "the render". `Profiler` supplies React's own measure of each subtree.
  const t0 = performance.now()
  const builtTab = buildIntraopTabContentProps({ ...props, logEventText, logBuildSummary })
  const t1 = performance.now()
  const tabContent = useStableRenderModel(builtTab)
  const t2 = performance.now()
  const builtSheets = buildIntraopSheetsProps(props)
  const t3 = performance.now()
  const sheets = useStableRenderModel(builtSheets)
  const t4 = performance.now()
  recordRenderPhases({
    buildTab: t1 - t0,
    walkTab: t2 - t1,
    buildSheets: t3 - t2,
    walkSheets: t4 - t3,
  })

  return (
    <>
      <View style={{ flex:1, width: screenWidth, overflow: "hidden" }} {...tabSwipeResponder.panHandlers}>
        <Animated.View style={{ flex: 1, ...(tabMotion ? { opacity: tabMotion.fade, transform: [{ translateX: tabMotion.slide }] } : {}) }}>
        <Profiler
          id="tab"
          onRender={(_id, _phase, actualDuration) => recordRenderPhases({ tabTree: actualDuration })}
        >
          <MemoizedIntraopTabContentHost {...tabContent} />
        </Profiler>
        </Animated.View>
      </View>
      <Profiler
        id="sheets"
        onRender={(_id, _phase, actualDuration) => recordRenderPhases({ sheetTree: actualDuration })}
      >
        <MemoizedIntraopSheetsHost {...sheets} />
      </Profiler>
    </>
  )
}

const FLUIDS_TICK_MS = 1_000

/**
 * The Fluids tab counts what running fluids and pumps have given up to now, so it is drawn again every second while it
 * is open; it used to change only on a switch of tab or a new entry (10.12.4).
 */
function useFluidsTabTick(active: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setTick(tick => tick + 1), FLUIDS_TICK_MS)
    return () => clearInterval(id)
  }, [active])
}
