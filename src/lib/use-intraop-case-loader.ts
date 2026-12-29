import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react"

import { apiJson, caseLoadErrorKey } from "@/lib/api"
import { notify } from "@/lib/notify"
import { useCaseLiveUpdates } from "@/lib/use-case-live-updates"
import { formLooksBusy } from "@/lib/use-live-section-pull"
import type { AirwayValues } from "@/lib/use-intraop-airway-section"
import { useOnCaseActivityFreshEntries } from "@/lib/case-activity-store"
import { loadPendingIntraopEvents } from "@/lib/pending-intraop-events"
import { autosaveManager } from "@/lib/autosave-manager"
import { onSectionSettled } from "@/lib/section-conflict-store"
import { buildLoadedIntraopCaseState } from "@/lib/intraop-case-hydration"
import { endNewsFromServer } from "@/lib/intraop-case-lifecycle"
import type { MonitoringOption } from "@/lib/intraop-option-mappers"
import type { TimetableData } from "@/components/IntraopTimetable"
import type { LogEvent } from "@/lib/intraop-log-event"
import type { rebuildActiveState } from "@/lib/intraop-active-state"
import type { VascularEntry } from "@/lib/intraop-types"
import type { LabResult } from "@/lib/labs"
import type { IntraopPreopSummary } from "@/lib/intraop-preop-summary"
import type { VentilationPanel } from "@/lib/airway-ventilation"
import type { CaseDetailDto } from "@lospor/core/case-detail"
import { usePreferences } from "@/lib/preferences-context"

/** A section's own values, for telling whether they changed; the chart's log is followed separately. */
function sectionStamp(section: unknown): string {
  const values: Record<string, unknown> = { ...(section as Record<string, unknown> | null | undefined) }
  for (const key of ["keyEvents", "timeSeriesData", "updatedAt", "syncRevision"]) delete values[key]
  return JSON.stringify(values)
}

type CaseInfo = {
  caseCode: string
  procedure?: string
  diagnosis?: string
  techniques?: string[]
  status?: string
  finalizedAt?: string | null
} | null

type UseIntraopCaseLoaderArgs = {
  caseId: string
  monitoringOptions: MonitoringOption[]
  complicationItems: string[]
  errorLabel: string
  enqueueEventSave: <T>(operation: () => Promise<T>) => Promise<T>
  runBatched: (fn: () => void) => void
  pendingSaveCountRef: MutableRefObject<number>
  legacyWebLogNeedsSyncRef: MutableRefObject<boolean>
  baseIntraopUpdatedAtRef: MutableRefObject<string | null>
  startRef: MutableRefObject<Date | null>
  setCaseInfo: Dispatch<SetStateAction<CaseInfo>>
  setTechniques: Dispatch<SetStateAction<string[]>>
  setPositions: Dispatch<SetStateAction<string[]>>
  setMonitoring: Dispatch<SetStateAction<string[]>>
  setPreop: Dispatch<SetStateAction<IntraopPreopSummary | null>>
  setCaseMonthYear: Dispatch<SetStateAction<string>>
  setCaseStartTime: Dispatch<SetStateAction<string>>
  setCaseEndTime: Dispatch<SetStateAction<string>>
  setCaseEndNextDay: Dispatch<SetStateAction<boolean>>
  setCaseTimezone: Dispatch<SetStateAction<string | null>>
  /** The intraop record as loaded (10.2.0: the stored airway list). */
  onIntraopRecord?: (intraop: Record<string, unknown>) => void
  /** Shows the airway section as the server holds it, without sending it back. */
  adoptAirway: (values: AirwayValues) => void
  /** A device's sizes are being chosen: nothing is changed under it. */
  airwayPickerOpen: boolean
  setAwVentExpanded: Dispatch<SetStateAction<VentilationPanel>>
  setAdvMonOpen: Dispatch<SetStateAction<boolean>>
  setVascularAccesses: Dispatch<SetStateAction<VascularEntry[]>>
  setPremedEveningText: Dispatch<SetStateAction<string>>
  setPremedMorningText: Dispatch<SetStateAction<string>>
  setSelectedComplications: Dispatch<SetStateAction<string[]>>
  setComplicationsNotes: Dispatch<SetStateAction<string>>
  hydrateFluidStatus: (stored: {
    urineMl?: number | null
    bloodLossMl?: number | null
  }) => void
  hydrateLabs: (stored: LabResult[] | undefined) => void
  setPendingCount: Dispatch<SetStateAction<number>>
  setSyncState: Dispatch<SetStateAction<"saved" | "saving" | "failed" | "offline">>
  setSyncErrorMessage: Dispatch<SetStateAction<string | null>>
  setLog: Dispatch<SetStateAction<LogEvent[]>>
  setElapsedMs: Dispatch<SetStateAction<number>>
  /** Sets every running item (infusions, fluids, agents, gas) at once. */
  applyActiveState: (active: ReturnType<typeof rebuildActiveState>) => void
  /** The case end once ended; the chart is read there. */
  endedAtRef: MutableRefObject<Date | null>
  /** An ended case was opened, or was ended on another device: show it as ended. */
  onEndedLoaded?: (endedAt: Date, autoEnded: boolean) => void
  /** The case was resumed on another device: show it as running (10.18.0). */
  onResumedElsewhere?: () => void
  setTimetable: Dispatch<SetStateAction<TimetableData>>
  setTtColCount: Dispatch<SetStateAction<number>>
  setCaseLoaded: Dispatch<SetStateAction<boolean>>
}

export function useIntraopCaseLoader({
  caseId,
  monitoringOptions,
  complicationItems,
  errorLabel,
  enqueueEventSave,
  runBatched,
  pendingSaveCountRef,
  legacyWebLogNeedsSyncRef,
  baseIntraopUpdatedAtRef,
  startRef,
  setCaseInfo,
  setTechniques,
  setPositions,
  setMonitoring,
  setPreop,
  setCaseMonthYear,
  setCaseStartTime,
  setCaseEndTime,
  setCaseEndNextDay,
  setCaseTimezone,
  adoptAirway,
  airwayPickerOpen,
  onIntraopRecord,
  setAwVentExpanded,
  setAdvMonOpen,
  setVascularAccesses,
  setPremedEveningText,
  setPremedMorningText,
  setSelectedComplications,
  setComplicationsNotes,
  hydrateFluidStatus,
  hydrateLabs,
  setPendingCount,
  setSyncState,
  setSyncErrorMessage,
  setLog,
  setElapsedMs,
  applyActiveState,
  endedAtRef,
  onEndedLoaded,
  onResumedElsewhere,
  setTimetable,
  setTtColCount,
  setCaseLoaded,
}: UseIntraopCaseLoaderArgs) {
  // Held in a ref: loadCase must keep its identity, or its effect reloads the case.
  const onEndedLoadedRef = useRef(onEndedLoaded)
  useEffect(() => { onEndedLoadedRef.current = onEndedLoaded }, [onEndedLoaded])
  const onResumedElsewhereRef = useRef(onResumedElsewhere)
  useEffect(() => { onResumedElsewhereRef.current = onResumedElsewhere }, [onResumedElsewhere])
  // The case as this screen last took it from the server: only a change to it is taken in while the screen is open.
  const adoptedRef = useRef<{ intraop: string; preop: string } | null>(null)
  const adoptedNotesRef = useRef("")
  const adoptedLinesRef = useRef("[]")
  const settledRef = useRef(false)
  const airwayOpenRef = useRef(airwayPickerOpen)
  useEffect(() => { airwayOpenRef.current = airwayPickerOpen }, [airwayPickerOpen])
  const serverEndRef = useRef<number | null | undefined>(undefined)
  const onIntraopRecordRef = useRef(onIntraopRecord)
  useEffect(() => { onIntraopRecordRef.current = onIntraopRecord }, [onIntraopRecord])
  // The screen starts several loads at once; the notice is said once (9.12.2).
  const autoEndNoticeShownRef = useRef(false)
  const { tc } = usePreferences()
  const loadCase = useCallback(async (silent = false) => {
    try {
      if (!silent) await autosaveManager.flushCase(caseId).catch(() => {})
      const markBefore = autosaveManager.changeMark(caseId, "intraop")
      const data = await apiJson<CaseDetailDto>(`/api/cases/${caseId}`)
      const markAfter = autosaveManager.changeMark(caseId, "intraop")
      const localIntraop = await autosaveManager.outbox.load<Record<string, unknown>>(caseId, "intraop")
      const visibleData: CaseDetailDto = localIntraop
        ? ({ ...data, intraop: { ...(data.intraop ?? {}), ...localIntraop } } as CaseDetailDto)
        : data
      const pending = await loadPendingIntraopEvents<LogEvent>(caseId)
      const pendingMutations = await autosaveManager.eventMutations.load(caseId)
      const hydrated = buildLoadedIntraopCaseState(
        visibleData,
        pending,
        monitoringOptions,
        complicationItems,
        pendingMutations,
      )
      legacyWebLogNeedsSyncRef.current = hydrated.legacyWebLogNeedsSync
      baseIntraopUpdatedAtRef.current = hydrated.baseIntraopUpdatedAt ?? baseIntraopUpdatedAtRef.current
      // The confirmed copy and its revision are what this screen shows, so they move only when it takes the case in
      // (10.21.1): moved by every look, another device's change passed for known, and the next save wrote over it.
      const confirmShown = () => autosaveManager.hydrateSection(
        caseId,
        "intraop",
        (data.intraop ?? {}) as Record<string, unknown>,
        hydrated.baseIntraopRevision ?? hydrated.baseIntraopUpdatedAt ?? null,
      )
      const { airway } = hydrated
      const applyFields = () => {
        setTechniques(hydrated.caseTechniques)
        if (hydrated.positions) setPositions(hydrated.positions)
        setMonitoring(hydrated.monitoring)
        // Use the visible snapshot (server plus the durable local outbox)
        // so Smart Equipment preparation and airway changes do not jump
        // backwards while offline or while a queued patch is flushing.
        onIntraopRecordRef.current?.((visibleData.intraop ?? {}) as Record<string, unknown>)
        // Taken in whole, an emptied field included: the saved copy is what this screen now shows, not an edit to send.
        adoptAirway({
          awTools: airway.tools ?? [], awDevices: airway.devices ?? [], awLmaSize: airway.lmaSize ?? null,
          awOralTubeSize: airway.oralTubeSize ?? null, awOralCuffed: airway.oralCuffed ?? null,
          awNasalTubeSize: airway.nasalTubeSize ?? null, awNasalCuffed: airway.nasalCuffed ?? null,
          awDltType: airway.dltType ?? null, awDltSide: airway.dltSide ?? null, awDltSize: airway.dltSize ?? null, awEbSize: airway.ebSize ?? null,
          awClGrade: airway.clGrade ?? "", awVentModes: airway.ventilationModes ?? [], awNotes: airway.notes ?? "",
          awPresentsIntubated: airway.presentsIntubated ?? false, awNotApplicable: airway.notApplicable ?? false,
        })
        if (airway.ventilationExpanded !== undefined) setAwVentExpanded(airway.ventilationExpanded)
        // A line being filled in and not yet saved stays, as the notes below do.
        const linesBefore = adoptedLinesRef.current
        const lines = hydrated.vascularAccesses
        if (lines) {
          setVascularAccesses(shown => JSON.stringify(shown) === linesBefore ? lines : shown)
          adoptedLinesRef.current = JSON.stringify(lines)
        }
        setPremedEveningText(hydrated.premedication.evening ?? "")
        setPremedMorningText(hydrated.premedication.morning ?? "")
        const complications = hydrated.complications ?? { selected: [], notes: "" }
        setSelectedComplications(complications.selected)
        // Notes typed and not yet saved stay: they have their own Save button.
        const notesBefore = adoptedNotesRef.current
        setComplicationsNotes(shown => shown === notesBefore ? complications.notes : shown)
        adoptedNotesRef.current = complications.notes
        // Adopts the stored figures without marking them dirty, so simply
        // visiting the tab does not write them back.
        hydrateFluidStatus(hydrated.fluidStatus)
        hydrateLabs(hydrated.labResults)
      }
      const applyCase = () => {
        setPreop(hydrated.preop)
        setCaseMonthYear(hydrated.timing.monthYear)
        if (hydrated.timing.startTime) setCaseStartTime(hydrated.timing.startTime)
        if (hydrated.timing.endTime) setCaseEndTime(hydrated.timing.endTime)
        if (hydrated.timing.endTimeNextDay != null) setCaseEndNextDay(hydrated.timing.endTimeNextDay)
        setCaseTimezone(hydrated.timing.timezone)
        if (hydrated.hasAdvancedMonitoring) setAdvMonOpen(true)
      }
      const fromServer = { intraop: sectionStamp(data.intraop), preop: sectionStamp(data.preop) }
      // Only on a quiet screen with nothing of its own to save, and only from a read no save of this screen overtook.
      const mayAdopt = silent && pendingSaveCountRef.current === 0 && !localIntraop && (settledRef.current || !formLooksBusy())
        && !airwayOpenRef.current && markBefore === markAfter
      if (mayAdopt) settledRef.current = false
      runBatched(() => {
        // Held to the same rule as every field below rather than written
        // unconditionally. A silent refresh is the 15s poll, and caseInfo is
        // what the header reads: replacing it from the server while a save is
        // still outstanding reverts the technique line the clinician just set,
        // then restores it a poll later. Same clobber the `!silent` guard was
        // added for -- caseInfo simply sat outside it.
        if (!silent || pendingSaveCountRef.current === 0) {
          setCaseInfo(hydrated.caseInfo)
        }
        if (!silent) {
          if (pendingSaveCountRef.current === 0) {
            confirmShown()
            applyFields()
          }
          applyCase()
          adoptedRef.current = fromServer
        } else if (mayAdopt) {
          // Changed on another device: the open screen takes it in without a reload.
          confirmShown()
          if (adoptedRef.current?.intraop !== fromServer.intraop) applyFields()
          if (adoptedRef.current?.intraop !== fromServer.intraop || adoptedRef.current?.preop !== fromServer.preop) applyCase()
          adoptedRef.current = fromServer
        }

        const managerState = autosaveManager.getState(caseId)
        setPendingCount(pending.length)
        setSyncErrorMessage(managerState.blocked?.message ?? null)
        setSyncState(
          managerState.status === "blocked" || managerState.status === "failed"
            ? "failed"
            : pending.length > 0 || managerState.status === "queued"
              ? "offline"
              : "saved",
        )
        setLog(hydrated.rawLog)
        const loadedTimetable = hydrated.loadedTimetable
        startRef.current = loadedTimetable.startDate
        if (loadedTimetable.startDate) setElapsedMs(loadedTimetable.elapsedMs)
        // Ended or resumed on another device (10.18.0). Anything of this screen's own still to save wins.
        const news = silent && pendingSaveCountRef.current === 0 && !localIntraop
          ? endNewsFromServer({ lastFromServer: serverEndRef.current, fromServer: hydrated.endedAt, onScreen: endedAtRef.current })
          : null
        if (!localIntraop) serverEndRef.current = hydrated.endedAt?.getTime() ?? null
        endedAtRef.current = hydrated.endedAt
        if (hydrated.endedAt && (!silent || news === "ended")) onEndedLoadedRef.current?.(hydrated.endedAt, !!data.intraop?.autoEndedAt)
        if (news === "resumed") onResumedElsewhereRef.current?.()
        if (news) setCaseEndTime(hydrated.timing.endTime ?? "")
        applyActiveState(hydrated.active)
        // Ended automatically 48 hours after it started: say so once on open.
        if (!silent && data.intraop?.autoEndedAt && !autoEndNoticeShownRef.current) {
          autoEndNoticeShownRef.current = true
          notify(tc("tfEndCase"), tc("autoEndedNotice"))
        }
        if (loadedTimetable.timetable) {
          setTimetable(loadedTimetable.timetable)
          setTtColCount(loadedTimetable.columnCount)
        }
        setCaseLoaded(true)
      })
    } catch (err) {
      if (!silent) {
        notify(errorLabel, tc(caseLoadErrorKey(err)))
      }
    }
  }, [
    baseIntraopUpdatedAtRef,
    caseId,
    complicationItems,
    errorLabel,
    legacyWebLogNeedsSyncRef,
    monitoringOptions,
    pendingSaveCountRef,
    runBatched,
    applyActiveState,
    adoptAirway,
    endedAtRef,
    setAdvMonOpen,
    setAwVentExpanded,
    setCaseEndNextDay,
    setCaseEndTime,
    setCaseTimezone,
    setCaseInfo,
    setCaseLoaded,
    setCaseMonthYear,
    setCaseStartTime,
    setComplicationsNotes,
    hydrateFluidStatus,
    hydrateLabs,
    setElapsedMs,
    setLog,
    setMonitoring,
    setPendingCount,
    setPositions,
    setPremedEveningText,
    setPremedMorningText,
    setPreop,
    setSelectedComplications,
    setSyncErrorMessage,
    setSyncState,
    setTechniques,
    setTimetable,
    setTtColCount,
    setVascularAccesses,
    startRef,
    tc,
  ])

  useEffect(() => {
    loadCase()
  }, [loadCase])

  useCaseLiveUpdates(caseId, async () => {
    await enqueueEventSave(() => loadCase(true))
  }, { pollIntervalMs: 15_000 })
  // Editing cues (10.15.0): a colleague's new entry is pulled at once, while it still glows.
  useOnCaseActivityFreshEntries(caseId, () => { void enqueueEventSave(() => loadCase(true)) })

  // A field changed on two devices was settled (10.21.1): the screen shows what was kept, without waiting for a quiet moment.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const off = onSectionSettled(settled => {
      if (settled.caseId !== caseId || settled.section !== "intraop") return
      settledRef.current = true
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { void enqueueEventSave(() => loadCase(true)) }, 300)
    })
    return () => { off(); if (timer) clearTimeout(timer) }
  }, [caseId, enqueueEventSave, loadCase])

  return { loadCase }
}
