import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react"

import { apiJson } from "@/lib/api"
import { notify } from "@/lib/notify"
import { useCaseLiveUpdates } from "@/lib/use-case-live-updates"
import { useOnCaseActivityFreshEntries } from "@/lib/case-activity-store"
import { loadPendingIntraopEvents } from "@/lib/pending-intraop-events"
import { autosaveManager } from "@/lib/autosave-manager"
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
  setAwTools: Dispatch<SetStateAction<string[]>>
  setAwDevices: Dispatch<SetStateAction<string[]>>
  /** The intraop record as loaded (10.2.0: the stored airway list). */
  onIntraopRecord?: (intraop: Record<string, unknown>) => void
  setAwLmaSize: Dispatch<SetStateAction<string | null>>
  setAwOralTubeSize: Dispatch<SetStateAction<string | null>>
  setAwOralCuffed: Dispatch<SetStateAction<boolean | null>>
  setAwNasalTubeSize: Dispatch<SetStateAction<string | null>>
  setAwNasalCuffed: Dispatch<SetStateAction<boolean | null>>
  setAwDltType: Dispatch<SetStateAction<"Carlens" | "Robertshaw" | null>>
  setAwDltSide: Dispatch<SetStateAction<"Left" | "Right" | null>>
  setAwDltSize: Dispatch<SetStateAction<number | null>>
  setAwEbSize: Dispatch<SetStateAction<number | null>>
  setAwClGrade: Dispatch<SetStateAction<string>>
  setAwVentModes: Dispatch<SetStateAction<string[]>>
  setAwVentExpanded: Dispatch<SetStateAction<VentilationPanel>>
  setAwNotes: Dispatch<SetStateAction<string>>
  setAwPresentsIntubated: Dispatch<SetStateAction<boolean>>
  setAwNotApplicable: Dispatch<SetStateAction<boolean>>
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
  setAwTools,
  setAwDevices,
  onIntraopRecord,
  setAwLmaSize,
  setAwOralTubeSize,
  setAwOralCuffed,
  setAwNasalTubeSize,
  setAwNasalCuffed,
  setAwDltType,
  setAwDltSide,
  setAwDltSize,
  setAwEbSize,
  setAwClGrade,
  setAwVentModes,
  setAwVentExpanded,
  setAwNotes,
  setAwPresentsIntubated,
  setAwNotApplicable,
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
  const serverEndRef = useRef<number | null | undefined>(undefined)
  const onIntraopRecordRef = useRef(onIntraopRecord)
  useEffect(() => { onIntraopRecordRef.current = onIntraopRecord }, [onIntraopRecord])
  // The screen starts several loads at once; the notice is said once (9.12.2).
  const autoEndNoticeShownRef = useRef(false)
  const { tc } = usePreferences()
  const loadCase = useCallback(async (silent = false) => {
    try {
      if (!silent) await autosaveManager.flushCase(caseId).catch(() => {})
      const data = await apiJson<CaseDetailDto>(`/api/cases/${caseId}`)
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
      autosaveManager.hydrateSection(
        caseId,
        "intraop",
        (data.intraop ?? {}) as Record<string, unknown>,
        hydrated.baseIntraopRevision ?? hydrated.baseIntraopUpdatedAt ?? null,
      )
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
            setTechniques(hydrated.caseTechniques)
            if (hydrated.positions) setPositions(hydrated.positions)
            setMonitoring(hydrated.monitoring)
            // Use the visible snapshot (server plus the durable local outbox)
            // so Smart Equipment preparation and airway changes do not jump
            // backwards while offline or while a queued patch is flushing.
            onIntraopRecordRef.current?.((visibleData.intraop ?? {}) as Record<string, unknown>)
            if (hydrated.airway.tools) setAwTools(hydrated.airway.tools)
            if (hydrated.airway.devices) setAwDevices(hydrated.airway.devices)
            if (hydrated.airway.lmaSize != null) setAwLmaSize(hydrated.airway.lmaSize)
            if (hydrated.airway.oralTubeSize != null) setAwOralTubeSize(hydrated.airway.oralTubeSize)
            if (hydrated.airway.oralCuffed != null) setAwOralCuffed(hydrated.airway.oralCuffed)
            if (hydrated.airway.nasalTubeSize != null) setAwNasalTubeSize(hydrated.airway.nasalTubeSize)
            if (hydrated.airway.nasalCuffed != null) setAwNasalCuffed(hydrated.airway.nasalCuffed)
            if (hydrated.airway.dltType != null) setAwDltType(hydrated.airway.dltType)
            if (hydrated.airway.dltSide != null) setAwDltSide(hydrated.airway.dltSide)
            if (hydrated.airway.dltSize != null) setAwDltSize(hydrated.airway.dltSize)
            if (hydrated.airway.ebSize != null) setAwEbSize(hydrated.airway.ebSize)
            if (hydrated.airway.clGrade != null) setAwClGrade(hydrated.airway.clGrade)
            if (hydrated.airway.ventilationModes) {
              setAwVentModes(hydrated.airway.ventilationModes)
              if (hydrated.airway.ventilationExpanded !== undefined) setAwVentExpanded(hydrated.airway.ventilationExpanded)
            }
            if (hydrated.airway.notes != null) setAwNotes(hydrated.airway.notes)
            if (hydrated.airway.presentsIntubated != null) setAwPresentsIntubated(hydrated.airway.presentsIntubated)
            if (hydrated.airway.notApplicable != null) setAwNotApplicable(hydrated.airway.notApplicable)
            if (hydrated.vascularAccesses) setVascularAccesses(hydrated.vascularAccesses)
            if (hydrated.premedication.evening != null) setPremedEveningText(hydrated.premedication.evening)
            if (hydrated.premedication.morning != null) setPremedMorningText(hydrated.premedication.morning)
            if (hydrated.complications) {
              setSelectedComplications(hydrated.complications.selected)
              setComplicationsNotes(hydrated.complications.notes)
            }
            // Adopts the stored figures without marking them dirty, so simply
            // visiting the tab does not write them back.
            hydrateFluidStatus(hydrated.fluidStatus)
            hydrateLabs(hydrated.labResults)
          }
          setPreop(hydrated.preop)
          setCaseMonthYear(hydrated.timing.monthYear)
          if (hydrated.timing.startTime) setCaseStartTime(hydrated.timing.startTime)
          if (hydrated.timing.endTime) setCaseEndTime(hydrated.timing.endTime)
          if (hydrated.timing.endTimeNextDay != null) setCaseEndNextDay(hydrated.timing.endTimeNextDay)
          setCaseTimezone(hydrated.timing.timezone)
          if (hydrated.hasAdvancedMonitoring) setAdvMonOpen(true)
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
    } catch {
      if (!silent) {
        notify(errorLabel, tc("caseLoadFailed"))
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
    endedAtRef,
    setAdvMonOpen,
    setAwClGrade,
    setAwDevices,
    setAwDltSide,
    setAwDltSize,
    setAwDltType,
    setAwEbSize,
    setAwLmaSize,
    setAwNasalCuffed,
    setAwNasalTubeSize,
    setAwNotes,
    setAwPresentsIntubated,
    setAwNotApplicable,
    setAwOralCuffed,
    setAwOralTubeSize,
    setAwTools,
    setAwVentExpanded,
    setAwVentModes,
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

  return { loadCase }
}
