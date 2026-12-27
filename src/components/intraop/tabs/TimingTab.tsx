import { View, Text, TouchableOpacity } from "react-native"
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { serverNow } from "@/lib/server-clock"
import { colors } from "@/theme/colors"
import { endThatHasCome } from "@/lib/intraop-running-end"
import { useState, type ReactNode, type RefObject } from "react"
import {
  daysBetweenDateKeys,
  defaultEndDayOffset,
  durationMinutesBetween,
  earliestEndDateKey,
  endInstantForWallClock,
  formatDateKeyShort,
  localDateKey,
  localTimeOf,
  shiftDateKey,
} from "@lospor/core/intraop-time"
import { clockTimeFromHhmm, formatClockTime, type ClockTime } from "@lospor/core/time-entry"
import { formatCaseDuration, startAsksForEnd } from "@lospor/core/intraop-commands"
import { DayStepper } from "@/components/DayStepper"
import { TimeWheel } from "@/components/TimeWheel"
import { CELL_MENU_COPY } from "@/lib/intraop-cell-menu-copy"
import { EndCorrectionReasons } from "@/components/intraop/EndCorrectionReasons"
import { usePreferences } from "@/lib/preferences-context"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { startAtDayProps, startInstantForEntry, type IntraopTimingOverrides } from "@/lib/intraop-timing"
import type { EndCasePreset } from "@/lib/use-end-case-time"
import { useShade } from "@/theme/shade"
import { useIntraopHeaderScroll } from "../IntraopHeaderCollapse"
import { OverflowCueScrollView } from "../OverflowCueScrollView"
import { useLocalSearchParams } from "expo-router"
import { CaseNotesField } from "../CaseNotesField"

/**
 * The start and end of anaesthesia (10.12.4): laid out and used as the web's
 * timeline section. A Start case button opens a card with Start now, a start
 * date and the time wheel; once started, the start shows as a locked badge.
 * An End case button opens the same card with End now and the length the
 * chosen end gives; once ended, the end date and a chip that opens the card
 * to change it.
 */
export function TimingTab({
  caseStartTime, setCaseStartTime, caseEndTime, setCaseEndTime,
  caseEndNextDay, setCaseEndNextDay, timingSaving, saveTiming, startRef, endedAtRef, caseTimezone, tc, onEndCase, onStarted,
}: {
  caseMonthYear: string
  setCaseMonthYear: (v: string) => void
  caseStartTime: string
  setCaseStartTime: (v: string) => void
  caseEndTime: string
  setCaseEndTime: (v: string) => void
  caseEndNextDay: boolean
  setCaseEndNextDay: (updater: (v: boolean) => boolean) => void
  timingSaving: boolean
  saveTiming: (overrides?: IntraopTimingOverrides) => void
  startRef: RefObject<Date | null>
  /** The stored end, to show its date. */
  endedAtRef?: RefObject<Date | null>
  caseTimezone?: string | null
  tc: (key: ClinicalStringKey) => string
  /**
   * Ends a running case through the End case sheet, at this end or now: what is
   * still running is stopped or continued postoperatively first, at the same
   * moment, and then the case ends. A bare end time used to end the case with
   * everything still running, and the stops then fell after the end.
   */
  onEndCase?: (preset?: EndCasePreset | null) => void
  /** The case was started now: the timeline is what is needed next. */
  onStarted?: () => void
}) {
  const shade = useShade()
  const { language } = usePreferences()
  const { id: caseId } = useLocalSearchParams<{ id?: string }>()
  const wheelLabels = CELL_MENU_COPY[language === "bg" ? "bg" : "en"].wheel
  const { onScroll, scrollEventThrottle } = useIntraopHeaderScroll()
  // One card at a time, opened from its button, as the web's floating card.
  const [card, setCard] = useState<"start" | "end" | null>(null)
  const [wheel, setWheel] = useState<ClockTime>({ hour: 0, minute: 0 })
  // The end card opened by itself because the start was 12 hours back or more: it asks whether the case has ended.
  const [askedForEnd, setAskedForEnd] = useState(false)
  const closeCard = () => { setCard(null); setAskedForEnd(false) }
  const openCard = (which: "start" | "end", initial: string) => {
    if (card === which) { closeCard(); return }
    setWheel(clockTimeFromHhmm(initial) ?? { hour: 0, minute: 0 })
    setAskedForEnd(false)
    if (which === "start") setStartDayKey(null)
    setCard(which)
  }
  // Dates in the case's zone. Left at "Today", a typed start keeps the old
  // rule (a time ahead of now means yesterday); a stepped date places it on
  // that date. The end follows the start, the next day when its clock time
  // is earlier, until the end's own stepper moves it.
  const zone = clinicalTimeZone(caseTimezone)
  const dayNow = () => (zone && localDateKey(serverNow(), zone)) ?? serverNow().toISOString().slice(0, 10)
  const todayKey = dayNow()
  // Null until stepped: a tab left open over midnight must not keep the day it was opened on.
  const [startDayKey, setStartDayKey] = useState<string | null>(null)
  const startDay = startAtDayProps(startDayKey, todayKey, setStartDayKey)
  const startKey = startRef.current && zone ? localDateKey(startRef.current, zone) : null
  const endKey = endedAtRef?.current && zone ? localDateKey(endedAtRef.current, zone) : null
  const formatDay = (key: string) => formatDateKeyShort(key, language === "bg" ? "bg" : "en") ?? key
  // Changing the end of a case that has ended asks why first (10.1.0).
  const [pendingEnd, setPendingEnd] = useState<IntraopTimingOverrides | null>(null)
  const saveEnd = (overrides: IntraopTimingOverrides) => {
    const ended = endedAtRef?.current
    const start = startRef.current
    // Only an end that has come is corrected with a reason; a planned end still ahead just moves (as the server takes it).
    if (!ended || !start || !zone || !overrides.endTime || ended.getTime() > serverNow().getTime()) { saveTiming(overrides); return }
    const offset = overrides.endDayOffset ?? defaultEndDayOffset(start, overrides.endTime, zone)
    const next = endInstantForWallClock(start, overrides.endTime, zone, offset)
    if (!next || next.getTime() === ended.getTime()) { saveTiming(overrides); return }
    setPendingEnd(overrides)
  }
  // The start is locked once saved; while it saves, the time just chosen is shown locked. One that failed to save is
  // entered again from Start case.
  const startLocked = !!startRef.current || (!!caseStartTime && timingSaving)
  // Started and not yet ended (a planned end still ahead counts as running).
  const running = !!startRef.current && !(endedAtRef?.current && endedAtRef.current.getTime() <= serverNow().getTime() + 60_000)
  /** An end time given while the case runs: one that has come ends the case through the sheet; one still ahead is a planned end. */
  const endRunningCase = (hhmm: string, dayOffset?: number): boolean => {
    const start = startRef.current
    if (!running || !onEndCase || !start || !zone) return false
    const instant = dayOffset == null ? endThatHasCome(start, hhmm, zone, serverNow()) : endInstantForWallClock(start, hhmm, zone, dayOffset)
    if (!instant || instant.getTime() > serverNow().getTime() + 60_000) return false
    const dayKey = localDateKey(instant, zone)
    if (!dayKey) return false
    onEndCase({ dayKey, hhmm })
    return true
  }
  const keepSavedEnd = () => {
    const ended = endedAtRef?.current
    if (ended && zone) setCaseEndTime(localTimeOf(ended, zone) ?? caseEndTime)
    setPendingEnd(null)
  }
  // Now on the server clock, in the case zone (10.9.0).
  // Read when pressed: the tab may have been drawn long before, even on the day before.
  const clockNow = () => (zone ? localTimeOf(serverNow(), zone) : null) ?? `${String(serverNow().getHours()).padStart(2,"0")}:${String(serverNow().getMinutes()).padStart(2,"0")}`

  // The start: now, or the wheel's time on the chosen date. A case started 12 hours back or more is being charted
  // afterwards, so the end card opens at once and asks; closing it leaves the case running.
  const applyStart = (overrides: IntraopTimingOverrides, instant: Date | null, hhmm: string) => {
    setCaseStartTime(hhmm)
    saveTiming(overrides)
    closeCard()
    if (instant && startAsksForEnd(instant, serverNow()) && !caseEndTime) {
      setWheel(clockTimeFromHhmm(hhmm) ?? { hour: 0, minute: 0 })
      setAskedForEnd(true)
      setCard("end")
    }
  }
  const startNow = () => {
    setStartDayKey(null)
    const hhmm = clockNow()
    applyStart({ startTime: hhmm }, null, hhmm)
    onStarted?.()
  }
  const startAt = () => {
    const hhmm = formatClockTime(wheel)
    const instant = zone ? startInstantForEntry(serverNow(), hhmm, startDayKey, zone) : null
    applyStart(startDayKey ? { startTime: hhmm, startDayKey } : { startTime: hhmm }, instant, hhmm)
  }

  // The end: now, or the wheel's time. A running case ends through the End case sheet.
  const endNow = () => {
    closeCard()
    if (running && onEndCase) { onEndCase(null); return }
    const offset = startKey ? Math.max(0, daysBetweenDateKeys(startKey, dayNow()) ?? 0) : 0
    const hhmm = clockNow()
    setCaseEndTime(hhmm)
    if ((offset > 0) !== caseEndNextDay) setCaseEndNextDay(() => offset > 0)
    saveEnd({ endTime: hhmm, endDayOffset: offset })
  }
  // The day an end typed in the card falls on: a saved end keeps its day, a first end follows the start (the next day
  // when its clock time is earlier). The card's length and Confirm both use it, so what is shown is what is saved.
  const endDayOffsetFor = (hhmm: string): number | null => {
    const start = startRef.current
    if (!start || !zone) return null
    return startKey && endKey ? daysBetweenDateKeys(startKey, endKey) ?? 0 : defaultEndDayOffset(start, hhmm, zone)
  }
  const endAt = () => {
    const hhmm = formatClockTime(wheel)
    closeCard()
    if (endRunningCase(hhmm)) return
    const offset = endDayOffsetFor(hhmm)
    setCaseEndTime(hhmm)
    if (offset != null && (offset > 0) !== caseEndNextDay) setCaseEndNextDay(() => offset > 0)
    saveEnd(offset == null ? { endTime: hhmm } : { endTime: hhmm, endDayOffset: offset })
  }
  // The length the wheel's end would give, and whether it is no end at all (at or before the start).
  const endPreview = (() => {
    const start = startRef.current
    if (card !== "end" || !start || !zone) return null
    const hhmm = formatClockTime(wheel)
    // On a running case, a time that has come ends it then, whatever day a planned end was on.
    const come = running ? endThatHasCome(start, hhmm, zone, serverNow()) : null
    if (come) return come
    return endInstantForWallClock(start, hhmm, zone, endDayOffsetFor(hhmm) ?? 0)
  })()
  const endPreviewLabel = endPreview && startRef.current ? formatCaseDuration(endPreview.getTime() - startRef.current.getTime()) : null
  const endAtStart = !!endPreview && !!startRef.current && endPreview.getTime() <= startRef.current.getTime()

  // The saved length, as the summary under the times.
  let durationStr = ""
  const storedMinutes = startRef.current && endedAtRef?.current ? durationMinutesBetween(startRef.current, endedAtRef.current) : null
  if (storedMinutes != null && storedMinutes > 0) {
    const h = Math.floor(storedMinutes / 60); const m = storedMinutes % 60
    durationStr = h > 0 ? `${h} ${tc("hoursShort")} ${m} ${tc("minutesShort")}` : `${m} ${tc("minutesShort")}`
  }

  const pill = (label: string, tone: "start" | "end", filled: boolean, onPress: () => void, testID: string) => {
    const colour = tone === "start" ? shade("#3b82f6") : shade("#ef4444")
    return (
      <TouchableOpacity testID={testID} accessibilityRole="button" onPress={onPress}
        style={{ alignSelf: "flex-start", justifyContent: "center", minHeight: 44, paddingHorizontal: 16, borderRadius: 999,
          borderWidth: 2, borderColor: colour, backgroundColor: filled ? colour : "transparent" }}>
        <Text style={{ color: filled ? colors.onAccent : colour, fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{label}</Text>
      </TouchableOpacity>
    )
  }
  const button = (label: string, colour: string, onPress: () => void, testID: string, disabled = false) => (
    <TouchableOpacity testID={testID} accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={{ minHeight: 48, borderRadius: 12, backgroundColor: colour, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ color: colors.onAccent, fontSize: 15, fontWeight: "800" }}>{label}</Text>
    </TouchableOpacity>
  )
  const cardBox = (tone: "start" | "end", testID: string, children: ReactNode) => (
    <View testID={testID} style={{ marginTop: 10, padding: 14, paddingTop: 34, gap: 12, borderRadius: 14, borderWidth: 1,
      borderColor: tone === "start" ? shade("#3b82f655") : shade("#ef444455"), backgroundColor: shade("#0f172a") }}>
      <TouchableOpacity testID={`${testID}-close`} accessibilityRole="button" accessibilityLabel={tc("timingClose")} onPress={closeCard}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={{ position: "absolute", top: 4, right: 10, zIndex: 1, padding: 4 }}>
        <Text style={{ color: shade("#94a3b8"), fontSize: 20, fontWeight: "700" }}>×</Text>
      </TouchableOpacity>
      {children}
    </View>
  )

  return (
    <OverflowCueScrollView style={{ flex:1 }} scrollViewStyle={{ flex:1 }} contentContainerStyle={{ padding:16, paddingBottom:40 }} onScroll={onScroll} scrollEventThrottle={scrollEventThrottle}>

      {/* START CASE: one button; the time is chosen in the card it opens */}
      <View style={{ marginBottom: 18 }}>
        {startLocked ? (
          <View testID="intraop-start-locked" style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44,
            paddingHorizontal: 16, borderRadius: 999, borderWidth: 2, borderColor: shade("#3b82f6"), backgroundColor: shade("#3b82f6") }}>
            <Text style={{ color: colors.onAccent, fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
              {tc("timingStartCase")} · {startKey ? `${formatDay(startKey)} · ` : ""}{caseStartTime}
            </Text>
            <Text style={{ color: colors.onAccent, opacity: 0.7, fontSize: 12, fontWeight: "600" }}>{tc("timingLocked")}</Text>
          </View>
        ) : pill(tc("timingStartCase"), "start", false, () => openCard("start", clockNow()), "intraop-start-case")}
        {!startLocked && card === "start" ? cardBox("start", "intraop-start-popover", <>
          {button(tc("timingStartNow"), shade("#3b82f6"), startNow, "intraop-start-now")}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: shade("#94a3b8"), fontSize: 13, fontWeight: "700" }}>{tc("timingStartAt")}</Text>
            <DayStepper value={startDay.dayKey} onChange={startDay.onDayChange} todayKey={todayKey} min={shiftDateKey(todayKey, -14)} max={todayKey}
              language={language} label={tc("timingStartDate")} testID="intraop-start-day" />
          </View>
          <TimeWheel hour={wheel.hour} minute={wheel.minute} onChange={setWheel} labels={wheelLabels} />
          {button(tc("timingConfirm"), shade("#6366f1"), startAt, "intraop-start-confirm")}
        </>) : null}
      </View>

      {/* END CASE: the same card; once ended, the end day and a time chip that opens it to change the end */}
      <View style={{ marginBottom: 18 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          {caseEndTime ? (
            <DayStepper
              value={endKey ?? startKey ?? todayKey}
              onChange={key => {
                const offset = startKey ? daysBetweenDateKeys(startKey, key) : null
                if (offset == null || offset < 0 || !caseEndTime) return
                if (endRunningCase(caseEndTime, offset)) return
                setCaseEndNextDay(() => offset > 0)
                saveEnd({ endTime: caseEndTime, endDayOffset: offset })
              }}
              todayKey={todayKey}
              min={startRef.current && zone && caseEndTime ? earliestEndDateKey(startRef.current, caseEndTime, zone) : startKey}
              max={startKey ? shiftDateKey(startKey, 2) : null}
              language={language}
              label={tc("timingEndDate")}
              disabled={!startKey || !caseEndTime}
              testID="intraop-end-day"
            />
          ) : null}
          {caseEndTime
            ? pill(`${tc("timingEndCase")} · ${caseEndTime}`, "end", true, () => openCard("end", caseEndTime), "intraop-end-time")
            // A case is started before it is ended: an end saved first hid Start case and left no way to set it.
            : startRef.current ? pill(tc("timingEndCase"), "end", false, () => openCard("end", clockNow()), "intraop-end-case") : null}
        </View>
        {card === "end" ? cardBox("end", "intraop-end-popover", <>
          {!caseEndTime ? button(tc("timingEndNow"), shade("#ef4444"), endNow, "intraop-end-now") : null}
          {askedForEnd ? <Text testID="intraop-end-asked" style={{ color: shade("#fbbf24"), fontSize: 13, fontWeight: "700" }}>{tc("endCaseAsked")}</Text> : null}
          <TimeWheel hour={wheel.hour} minute={wheel.minute} onChange={setWheel} labels={wheelLabels} />
          {endPreviewLabel ? (
            <Text testID="intraop-end-duration" style={{ color: shade("#94a3b8"), fontSize: 13, fontWeight: "700", textAlign: "center" }}>{tc("duration")}: {endPreviewLabel}</Text>
          ) : null}
          {endAtStart ? <Text testID="intraop-end-at-start" style={{ color: shade("#f87171"), fontSize: 13, fontWeight: "700", textAlign: "center" }}>{tc("endCaseAtBeforeStart")}</Text> : null}
          {button(tc("timingConfirm"), shade("#6366f1"), endAt, "intraop-end-confirm", endAtStart)}
        </>) : null}
      </View>

      {pendingEnd ? (
        <EndCorrectionReasons
          onChoose={reason => { saveTiming({ ...pendingEnd, endCorrectionReason: reason }); setPendingEnd(null) }}
          onCancel={keepSavedEnd}
          tc={tc}
        />
      ) : null}

      {storedMinutes != null && storedMinutes > 24 * 60 ? (
        <Text testID="intraop-longer-than-day" style={{ color:shade("#fbbf24"), fontSize:12, fontWeight:"800", marginBottom:12 }}>{tc("timingLongerThanDay")}</Text>
      ) : null}

      {/* Duration */}
      {durationStr ? (
        <View style={{ backgroundColor:shade("#0f1a2e"), borderRadius:12, padding:14,
          borderWidth:1, borderColor:shade("#1e3a5f"), alignItems:"center" }}>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700",
            textTransform:"uppercase", letterSpacing:1, marginBottom:4 }}>{tc("duration")}</Text>
          <Text style={{ color:shade("#93c5fd"), fontSize:24, fontWeight:"700" }}>{durationStr}</Text>
        </View>
      ) : null}

      {timingSaving && (
        <Text style={{ color:shade("#64748b"), fontSize:12, textAlign:"center", marginTop:12 }}>{tc("draftSaving")}</Text>
      )}

      {typeof caseId === "string" && caseId ? <CaseNotesField caseId={caseId} tc={tc} /> : null}
    </OverflowCueScrollView>
  )
}
