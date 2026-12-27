import { setActiveCaseZone } from "@/lib/case-clock"
import type { SaveIntraopEvent } from "@/lib/intraop-stamp"
import { askedAtCaseEnd } from "@lospor/core/case-readiness"
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { serverNow } from "@/lib/server-clock"
import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react"
import { confirmAction, notify } from "@/lib/notify"
import type { ActiveFluid, ActiveGasSettings, ActiveInfusion, LogEvent } from "@/lib/intraop-log-event"
import { buildFinaliseCaseState, buildReopenedEndedState, buildResumeCaseState, endCaseOpeningBlockers } from "@/lib/intraop-case-lifecycle"
import { buildEndCaseRunningItems, type EndCaseStopOptions } from "@/lib/intraop-end-case-items"
import type { EndCaseAfterEndItem, EndCaseCleanupItem, EndCaseStopContext } from "@/components/intraop/EndCaseSheet"
import type { RunningAgent } from "@/lib/use-intraop-running-state"
import { formatDateHHMM } from "@/lib/intraop-projection"
import { formatMessage } from "@/i18n/locale"
import { caseEndCovering, intraopEndCaseStopIds } from "@lospor/core/intraop-commands"
import { intraopAttentionItems, intraopAttentionText, type IntraopAttentionAction } from "@lospor/core/intraop-attention"
import { localTimeOf } from "@lospor/core/intraop-time"
import type { EndCasePreset } from "@/lib/use-end-case-time"
import { clockTimeFromHhmm, instantForTimeInCase, instantWithinCase } from "@lospor/core/time-entry"
import { startAsksForEnd } from "@lospor/core/intraop-commands"
import { setFluidTotal as logWithFluidTotal, type FluidProductTotal } from "@lospor/core/intraop-totals"
import { uid } from "@/lib/intraop-log-event"
import { logAfterAttentionAnswer, useIntraopAttention } from "@/lib/use-intraop-attention"
import type { SuggestionContext } from "@lospor/core/intraop-suggestions"
import { useCaseSaveState } from "@/lib/use-case-save-state"
import { useResumeCountdown } from "@/lib/use-resume-countdown"
import { promoteDraftCaseToInProgress, startAtDayProps, startInstantForEntry, type IntraopTimingOverrides } from "@/lib/intraop-timing"
import {
  buildIntraopEndTiming,
  buildIntraopStartTiming,
  isValidTimeZone,
  localDateKey,
} from "@lospor/core/intraop-time"
import {
  evaluateIntraopReadiness,
  type ClinicalIssueCode,
} from "@lospor/core/clinical-validation"
import { usePreferences, type ClinicalStringKey } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"
import type { VitalQuestionContext } from "@lospor/core/vital-questions"
import type { EventStatePatch } from "@/lib/event-patch-state"
import type { TechniqueSide } from "@lospor/core/technique-smart"

const INTRAOP_ISSUE_LABEL_KEYS: Partial<Record<ClinicalIssueCode, ClinicalStringKey>> = {
  missing_start_time: "issueAnaesthesiaStart",
  missing_end_time: "issueAnaesthesiaEnd",
  entries_after_case_end: "endCaseFinaliseBlocked",
  missing_technique: "issueAnaesthesiaTechnique",
  invalid_intraop_times: "issueInvalidTimes",
  missing_airway_documentation: "issueAirway",
  missing_position: "issuePosition",
  missing_monitoring: "issueMonitoring",
  missing_vascular_access: "issueVascularAccess",
  missing_vitals: "issueVitals",
  missing_medications: "issueMedications",
  missing_fluids: "issueFluids",
  missing_complication_documentation: "issueComplications",
}

type CaseInfoState = {
  caseCode: string
  procedure?: string
  diagnosis?: string
  techniques?: string[]
  status?: string
  finalizedAt?: string | null
}

type SaveEvent = SaveIntraopEvent
/** Resolves false when the change was refused or could not be saved. */
type SaveTiming = (overrides?: IntraopTimingOverrides) => Promise<boolean | void>
type PatchIntraopSection = (payload: Record<string, unknown>) => Promise<{ result?: string } | void | undefined>

type UseIntraopCaseLifecycleArgs = {
  startRef: MutableRefObject<Date | null>
  setElapsedMs: Dispatch<SetStateAction<number>>
  setCaseInfo: Dispatch<SetStateAction<CaseInfoState | null>>
  setCaseStartTime: Dispatch<SetStateAction<string>>
  setCaseEndTime: Dispatch<SetStateAction<string>>
  setCaseEndNextDay: Dispatch<SetStateAction<boolean>>
  caseTimezone: string | null
  save: SaveEvent
  saveTiming: SaveTiming
  patchIntraopSection: PatchIntraopSection
  cancelLabel: string
  activeAgents: RunningAgent[]
  activeGas: ActiveGasSettings
  activeInfusions: ActiveInfusion[]
  activeFluids: ActiveFluid[]
  stopAgent: (name: string, rowTs: null, options: EndCaseStopOptions) => void | Promise<void>
  stopGasSettings: (rowTs: null, options: EndCaseStopOptions) => void | Promise<void>
  stopInfusion: (target: ActiveInfusion, rowTs: null, options: EndCaseStopOptions) => void | Promise<void>
  stopFluidDirect: (target: ActiveFluid, context?: EndCaseStopContext) => void | Promise<void>
  getReadinessInput: () => Record<string, unknown>
  /** False until the case has loaded: what End case checks is not there yet (10.13.0). */
  caseLoaded?: boolean
  /** The saved log and its editors, for entries after the end and Resume. */
  timeline: {
    caseId: string | null
    log: LogEvent[]
    logRef: MutableRefObject<LogEvent[]>
    syncLog: (next: LogEvent[]) => Promise<boolean>
    removeEvent: (event: LogEvent) => Promise<void>
    labelOf: (event: LogEvent) => string
    endedAtRef: MutableRefObject<Date | null>
    resyncActiveRef: MutableRefObject<() => void>
    /** The vitals questions (10.1.0), when asked on this screen. */
    vitals?: VitalQuestionContext | null
    /** The suggestions (10.2.0), when any group is on and this screen holds the case. */
    suggestions?: Omit<SuggestionContext, "now"> | null
    /** What an answer's event changes in the screen's own state (the technique), in the moment it is saved. */
    onEventPatch?: (patch: EventStatePatch) => void
  }
}

export function useIntraopCaseLifecycle({
  startRef,
  setElapsedMs,
  setCaseInfo,
  setCaseStartTime,
  setCaseEndTime,
  setCaseEndNextDay,
  caseTimezone,
  save,
  saveTiming,
  patchIntraopSection,
  cancelLabel,
  activeAgents,
  activeGas,
  activeInfusions,
  activeFluids,
  stopAgent,
  stopGasSettings,
  stopInfusion,
  stopFluidDirect,
  getReadinessInput,
  caseLoaded = true,
  timeline,
}: UseIntraopCaseLifecycleArgs) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  const [endCaseOpen, setEndCaseOpenState] = useState(false)
  // The sheet opened by itself because a case was started 12 hours back or more: it asks whether the case has ended (10.9.0).
  const [endCaseAsked, setEndCaseAsked] = useState(false)
  // The end the sheet opens on: a time given on the Time tab, or an end already saved. Null opens on End now.
  const [endCasePreset, setEndCasePreset] = useState<EndCasePreset | null>(null)
  const setEndCaseOpen = (open: boolean) => { setEndCaseOpenState(open); if (!open) { setEndCaseAsked(false); setEndCasePreset(null) } }
  const [startAtOpen, setStartAtOpen] = useState(false)
  const [startAtInput, setStartAtInput] = useState("")
  // The day the Start at sheet places its time on; null is today (a time ahead
  // of now then means yesterday). The Time tab has the same stepper.
  const [startAtDayKey, setStartAtDayKey] = useState<string | null>(null)
  // Every time on this screen is read on the case's clock (10.13.2). Set while rendering, so the first rows already use it.
  setActiveCaseZone(caseTimezone)
  useEffect(() => () => setActiveCaseZone(null), [])
  const startAtZone = clinicalTimeZone(caseTimezone)
  const startAtTodayKey = (startAtZone && localDateKey(serverNow(), startAtZone)) ?? serverNow().toISOString().slice(0, 10)
  const [endCaseDecisions, setEndCaseDecisions] = useState<Record<string, "stop" | "continue">>({})
  const [continuedPostopItems, setContinuedPostopItems] = useState<string[]>([])
  const [caseEnded, setCaseEnded] = useState(false)
  const caseEndedAtRef = useRef<Date | null>(null)
  const [resumeSecsLeft, setResumeSecsLeft] = useState(0)
  const [resumeUnlimited, setResumeUnlimited] = useState(false)
  // The minute End case was opened at: entries dated after it, and stops
  // entered ahead and still unconfirmed, are answered before the case ends.
  // Which ones, and what each answer writes, is Core's (intraop-attention).
  const [endCaseAt, setEndCaseAt] = useState<Date | null>(null)
  // The end chosen with End at (10.1.0): entries after it are answered in the
  // sheet, before the case ends, and "happened" moves an entry to it. Null
  // while the sheet says End now, which keeps the minute it opened at.
  const [chosenEndTs, setChosenEndTs] = useState<string | null>(null)
  // Both are whole minutes: what was charted within that minute belongs to the case (caseEndCovering).
  const endMinute = chosenEndTs ? new Date(chosenEndTs) : endCaseAt
  const afterEndAt = endMinute ? caseEndCovering(timeline.log, endMinute) : null
  const attention = useIntraopAttention({
    log: timeline.log,
    logRef: timeline.logRef,
    endedAtRef: timeline.endedAtRef,
    syncLog: timeline.syncLog,
    resyncActiveRef: timeline.resyncActiveRef,
    vitals: timeline.vitals,
    suggestions: timeline.suggestions,
    onEventPatch: timeline.onEventPatch,
  })
  const saveState = useCaseSaveState(timeline.caseId)

  useResumeCountdown(caseEndedAtRef, resumeSecsLeft, setResumeSecsLeft)

  async function startCaseNow() {
    if (startRef.current) return
    const now = serverNow()
    const zone = clinicalTimeZone(caseTimezone)
    const timing = zone ? buildIntraopStartTiming(now, zone) : null
    if (!timing) return
    startRef.current = now
    setElapsedMs(0)
    setCaseStartTime(timing.startTime)
    await saveTiming(timing)
    setCaseInfo(promoteDraftCaseToInProgress)
    await save(
      { type: "clinical_event", label: "Anaesthesia start", color: shade("#22c55e") },
      timing.startedAt,
    )
  }

  async function startCaseAt(hhmm: string) {
    if (startRef.current) return
    const zone = clinicalTimeZone(caseTimezone)
    const startDate = zone ? startInstantForEntry(serverNow(), hhmm, startAtDayKey, zone) : null
    const timing = startDate && zone ? buildIntraopStartTiming(startDate, zone) : null
    if (!startDate || !timing) return
    startRef.current = startDate
    setElapsedMs(serverNow().getTime() - startDate.getTime())
    setCaseStartTime(timing.startTime)
    await saveTiming(timing)
    setCaseInfo(promoteDraftCaseToInProgress)
    await save({ type: "clinical_event", label: "Anaesthesia start", color: shade("#22c55e") }, timing.startedAt)
    setStartAtOpen(false)
    // Charted afterwards from 12 hours back or more: ask for the end at once. A question, not an assumption: closing the sheet
    // leaves the case running.
    // It passes the same check as the End case button: what End case cannot settle (no technique, ...) is said, and the sheet
    // waits for the button. Opened a moment later, once the Start at sheet has gone: iOS does not present one modal while
    // another is still being dismissed.
    if (startAsksForEnd(startDate, serverNow())) {
      setTimeout(() => {
        const blockers = endCaseOpeningBlockers(evaluateIntraopReadiness({ ...getReadinessInput(), endedAt: serverNow().toISOString() }).blockers)
        if (blockers.length > 0) {
          const lines = blockers.map(issue => `• ${INTRAOP_ISSUE_LABEL_KEYS[issue.code] ? tc(INTRAOP_ISSUE_LABEL_KEYS[issue.code] as ClinicalStringKey) : issue.code}`)
          notify(tc("requiredInfoMissing"), `${tc("completeBeforeEnding")}\n\n${lines.join("\n")}`)
          return
        }
        setEndCaseAt(new Date(Math.floor(serverNow().getTime() / 60_000) * 60_000))
        setEndCaseDecisions({})
        setChosenEndTs(null)
        setEndCaseAsked(true)
        setEndCasePreset(null)
        setEndCaseOpenState(true)
      }, 450)
    }
  }

  /** Opened after it ended: shown as ended, with Resume where allowed (9.12.1). */
  function restoreEndedCase(endedAt: Date, autoEnded: boolean) {
    // A planned end still ahead (set on the Time tab): the case is running; End case and the Time tab end it.
    if (endedAt.getTime() > serverNow().getTime() + 60_000) return
    const next = buildReopenedEndedState(endedAt, autoEnded, serverNow().getTime())
    caseEndedAtRef.current = endedAt
    timeline.endedAtRef.current = endedAt
    setCaseEnded(true)
    setResumeUnlimited(next.resumeUnlimited)
    setResumeSecsLeft(next.resumeSecsLeft)
  }

  /** Resumed on another device (10.18.0): the same as Resume here, with nothing to save. */
  function showResumedElsewhere() {
    const next = buildResumeCaseState()
    setCaseEnded(false)
    setResumeUnlimited(false)
    caseEndedAtRef.current = next.endedAt
    timeline.endedAtRef.current = null
    setResumeSecsLeft(next.resumeSecsLeft)
  }

  /** A fluid's total entered by hand (null: back to the calculated one), for everything given up to now or the case end. */
  async function setFluidTotal(row: FluidProductTotal, volumeMl: number | null, at?: string) {
    const now = serverNow()
    const ended = timeline.endedAtRef.current
    const upTo = at ?? (ended && ended.getTime() < now.getTime() ? ended : now).toISOString()
    await timeline.syncLog(logWithFluidTotal(timeline.logRef.current as never, row, volumeMl, upTo, now, uid) as LogEvent[])
  }

  async function finaliseCase(continuedItems: string[], endAt = serverNow().toISOString(), totals: { row: FluidProductTotal; volumeMl: number | null }[] = []) {
    // Ending an ended case again would move its saved end to now.
    if (caseEndedAtRef.current) return
    const endTs = Number.isNaN(Date.parse(endAt)) ? endAt : caseEndCovering(timeline.logRef.current, endAt).toISOString()
    // After the stops, so each total covers everything given up to the end.
    for (const { row, volumeMl } of totals) await setFluidTotal(row, volumeMl, endTs)
    setEndCaseOpen(false)
    const parsedEnd = new Date(endTs)
    const next = buildFinaliseCaseState(
      continuedItems,
      Number.isNaN(parsedEnd.getTime()) ? serverNow() : parsedEnd,
    )
    if (next.continuedItems) setContinuedPostopItems(next.continuedItems)
    const zone = clinicalTimeZone(caseTimezone)
    const timing = zone ? buildIntraopEndTiming(next.endedAt, zone) : null
    const endTime = timing?.endTime ?? next.endTime
    const startTime = startRef.current && zone
      ? buildIntraopStartTiming(startRef.current, zone)?.startTime
      : null
    const nextDay = !!startTime && endTime < startTime
    setCaseEndTime(endTime)
    setCaseEndNextDay(nextDay)
    const saved = await saveTiming({
      endTime,
      endedAt: timing?.endedAt,
      timezone: timing?.timezone,
      endTimeNextDay: nextDay,
    })
    // Refused (the server keeps an end it already has): say so, rather than show an ended case whose stops fall after the saved end.
    // The case stays running, with the end it showed before, so End case can be pressed again.
    if (saved === false) {
      const before = timeline.endedAtRef.current
      const beforeEnd = before && zone ? buildIntraopEndTiming(before, zone)?.endTime ?? "" : ""
      setCaseEndTime(beforeEnd)
      setCaseEndNextDay(!!startTime && !!beforeEnd && beforeEnd < startTime)
      notify(tc("tfEndCase"), tc("endCaseNotSaved"))
      return
    }
    // From here the chart is read at the end: continued items stop growing.
    timeline.endedAtRef.current = next.endedAt
    timeline.resyncActiveRef.current()
    setCaseEnded(true)
    caseEndedAtRef.current = next.endedAt
    setResumeSecsLeft(next.resumeSecsLeft)
  }

  /**
   * Opens End case. `preset` is an end given on the Time tab. With none, a case
   * that already has an end saved (set on the Time tab, or by an older version)
   * opens on that end: what is still running stops at it, and the end is not moved.
   */
  async function openEndCase(preset: EndCasePreset | null = null) {
    if (caseEndedAtRef.current) {
      notify(tc("tfEndCase"), tc("caseEnded"))
      return
    }
    // Pressed while the case is still loading, the check would find no start and no technique and say both are missing.
    if (!caseLoaded) {
      notify(tc("tfEndCase"), tc("loadingCase"))
      return
    }
    const readiness = evaluateIntraopReadiness({
      ...getReadinessInput(),
      endedAt: serverNow().toISOString(),
    })
    const labels = (issues: typeof readiness.issues) => issues.map(issue =>
      INTRAOP_ISSUE_LABEL_KEYS[issue.code]
        ? tc(INTRAOP_ISSUE_LABEL_KEYS[issue.code] as ClinicalStringKey)
        : issue.code,
    )
    // What is left open at the end -- something still running, an entry after now, a stop entered ahead -- is what the sheet itself
    // asks about (10.9.0): it blocks leaving intraop afterwards, never opening the sheet that settles it.
    const blockers = endCaseOpeningBlockers(readiness.blockers)
    if (blockers.length > 0) {
      notify(
        tc("requiredInfoMissing"),
        `${tc("completeBeforeEnding")}\n\n${labels(blockers).map(label => `• ${label}`).join("\n")}`,
      )
      return
    }
    const warnings = readiness.warnings.filter(issue => askedAtCaseEnd(issue.code))
    if (warnings.length > 0) {
      const proceed = await confirmAction(
        tc("sectionsIncomplete"),
        `${labels(warnings).map(label => `• ${label}`).join("\n")}\n\n${tc("continueAnywayQuestion")}`,
        { confirmLabel: tc("continueAnywayLabel"), cancelLabel },
      )
      if (!proceed) return
    }
    // Always the sheet, even with nothing left to answer: it is where End at
    // lives, and a case charted afterwards usually has nothing running (10.1.0).
    setEndCaseAt(new Date(Math.floor(serverNow().getTime() / 60_000) * 60_000))
    setEndCaseDecisions({})
    setChosenEndTs(null)
    setEndCaseAsked(false)
    setEndCasePreset(preset ?? savedEndPreset())
    setEndCaseOpenState(true)
  }

  /** The end already saved, when it is not ahead of now, as the sheet's End at. */
  function savedEndPreset(): EndCasePreset | null {
    const saved = timeline.endedAtRef.current
    const zone = clinicalTimeZone(caseTimezone)
    if (!saved || !zone || saved.getTime() > serverNow().getTime() + 60_000) return null
    const dayKey = localDateKey(saved, zone)
    const hhmm = localTimeOf(saved, zone)
    return dayKey && hhmm ? { dayKey, hhmm } : null
  }

  async function resumeCase() {
    const next = buildResumeCaseState()
    setCaseEnded(false)
    setResumeUnlimited(false)
    caseEndedAtRef.current = next.endedAt
    timeline.endedAtRef.current = null
    setResumeSecsLeft(next.resumeSecsLeft)
    setCaseEndTime(next.endTime)
    // Refused or not stored at all: said, or the chart would run here while the case is ended on the server.
    void patchIntraopSection(next.patch).then(saved => saved?.result, () => undefined).then(result => {
      if (result === undefined || result === "blocked") notify(tc("errorLabel"), tc("resumeNotSaved"))
    })
    // Offer to take back the stops End case made, so those items run again.
    const stopIds = new Set(intraopEndCaseStopIds(timeline.logRef.current))
    if (stopIds.size > 0 && await confirmAction(
      tc("resumeRemoveStopsTitle"),
      formatMessage(tc("resumeRemoveStopsMessage"), { count: stopIds.size }),
      { confirmLabel: tc("resumeRemoveStops"), cancelLabel: tc("resumeKeepStops") },
    )) {
      await timeline.syncLog(timeline.logRef.current.filter(event => !stopIds.has(event.id)))
    }
    timeline.resyncActiveRef.current()
  }

  // Each answer writes exactly what Core says it writes: "happened" moves an
  // entry to the end (a stop there is one Resume offers back), "did not
  // happen" deletes it with what depends on it, and an unconfirmed stop is
  // confirmed or withdrawn.
  async function resolveAfterEnd(id: string, action: IntraopAttentionAction) {
    const at = afterEndAt ?? serverNow()
    const next = logAfterAttentionAnswer(timeline.logRef.current, id, action, { now: serverNow(), endedAt: at })
    if (next) await timeline.syncLog(next)
    timeline.resyncActiveRef.current()
  }

  // Times in the case's own zone, never the device's.
  const clockOf = (ts: string) =>
    (isValidTimeZone(caseTimezone) ? localTimeOf(new Date(ts), caseTimezone) : null) ?? formatDateHHMM(new Date(ts))
  // A clock time typed on a card or in an edit (10.9.0): the first such time after the case started, never later than now (or the
  // end). A case from 23:50 and a typed 00:05 is the next day; 23:55 is five minutes after the start. Null: it belongs to no day of the case.
  const instantOf = (hhmm: string): string | null => {
    const clock = clockTimeFromHhmm(hhmm)
    const zone = clinicalTimeZone(caseTimezone)
    const started = startRef.current ?? timeline.suggestions?.startedAt
    if (!clock || !zone) return null
    return instantWithinCase(clock, { timeZone: zone, startedAt: started ? new Date(started) : null, endedAt: timeline.endedAtRef.current, now: serverNow() })?.toISOString() ?? null
  }
  // An edited entry's new time (10.9.0): the moment with that clock time nearest the entry's own, so a case of more than a day
  // never moves an entry back a whole day; still inside the case (not before its start minute, not after its end or now).
  const instantNear = (hhmm: string, reference: string): string | null => {
    const clock = clockTimeFromHhmm(hhmm)
    const zone = clinicalTimeZone(caseTimezone)
    const started = startRef.current ?? timeline.suggestions?.startedAt
    if (!clock || !zone || !Number.isFinite(Date.parse(reference))) return null
    const startDate = started ? new Date(started) : null
    const endDate = timeline.endedAtRef.current
    const at = instantForTimeInCase(clock, { timeZone: zone, reference: new Date(reference), startedAt: startDate, endedAt: endDate })
    if (!at) return null
    const startMs = startDate ? startDate.getTime() - (((startDate.getTime() % 60_000) + 60_000) % 60_000) : -Infinity
    const upper = endDate ? endDate.getTime() : serverNow().getTime() + 5 * 60_000
    return at.getTime() >= startMs && at.getTime() <= upper ? at.toISOString() : null
  }
  const afterEndItems: EndCaseAfterEndItem[] = afterEndAt
    ? intraopAttentionItems(timeline.log, { now: afterEndAt, endedAt: afterEndAt }).map(item => ({
        id: item.key,
        kind: item.kind,
        label: intraopAttentionText(item, language),
        time: clockOf(item.event.ts),
        color: item.event.color ?? shade("#fbbf24"),
      }))
    : []

  const endCaseRunningItems: EndCaseCleanupItem[] = buildEndCaseRunningItems({
    activeAgents,
    activeGas,
    activeInfusions,
    activeFluids,
    stopAgent,
    stopGasSettings,
    stopInfusion,
    stopFluid: stopFluidDirect,
    labels: {
      volatileInhalational: tc("volatileInhalational"),
      gasSettings: tc("gasSettings"),
      infusion: tc("trRowInfusion"),
      fluid: tc("trRowFluid"),
    },
  })

  return {
    endCaseOpen,
    endCaseAsked,
    endCasePreset,
    setEndCaseOpen,
    startAtOpen,
    setStartAtOpen,
    startAtInput,
    setStartAtInput,
    startAtDay: startAtDayProps(startAtDayKey, startAtTodayKey, setStartAtDayKey),
    /** Opens the Start at sheet at this time, on today. */
    openStartAt: (hhmm: string) => { setStartAtInput(hhmm); setStartAtDayKey(null); setStartAtOpen(true) },
    endCaseDecisions,
    setEndCaseDecisions,
    continuedPostopItems,
    caseEnded,
    resumeSecsLeft,
    resumeUnlimited,
    restoreEndedCase,
    showResumedElsewhere,
    startCaseNow,
    startCaseAt,
    openEndCase,
    finaliseCase,
    setFluidTotal,
    resumeCase,
    endCaseRunningItems,
    afterEndItems,
    resolveAfterEnd,
    setChosenEndTs,
    attention: { ...attention, clockOf, instantOf, instantNear, labelOf: timeline.labelOf, log: timeline.log, saveState, keepLogging: timeline.vitals?.keepLogging },
  }
}

/** What an answer's saved event changes in the screen's own technique state, applied in the moment it is saved. */
export function useEventStatePatch(
  setTechniques: (next: string[]) => void,
  setTechniqueSides: (next: Record<string, TechniqueSide>) => void,
): (patch: EventStatePatch) => void {
  return useCallback((patch: EventStatePatch) => {
    if (patch.techniques) setTechniques(patch.techniques)
    if (patch.techniqueSides) setTechniqueSides(patch.techniqueSides as Record<string, TechniqueSide>)
  }, [setTechniques, setTechniqueSides])
}
