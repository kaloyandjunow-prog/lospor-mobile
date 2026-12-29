import { followAutoFilledCopies } from "@lospor/core/intraop-vitals"
import { caseClockOf } from "@/lib/case-clock"
import { editDoseInCell } from "@/lib/dose-change-in-cell"
import { resolveEdit } from "@/lib/edit-conflict-ask"
import { entryBaseline } from "@/lib/entry-baseline"
import * as Haptics from "expo-haptics"
import { serverNow } from "@/lib/server-clock"
import { useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react"

import type { TimetableData } from "@/components/IntraopTimetable"
import { autosaveManager, onEventRefused } from "@/lib/autosave-manager"
import { eventsToTimetable, roundDown5Min } from "@/lib/intraop-projection"
import {
  loadPendingIntraopEvents,
  markIntraopEventFailed,
  markIntraopEventSynced,
  serializeIntraopEventForServer,
  stripIntraopLogSyncStatuses,
} from "@/lib/pending-intraop-events"
import { uid, type LogEvent } from "@/lib/intraop-log-event"
import { applyIntraopEventOps } from "@lospor/core/intraop-timetable-edit"
import { arrestEndRespace } from "@lospor/core/intraop-suggestions"
import { removalOf, restoreRemoved } from "@/lib/intraop-removal-undo"
import { planEventMutations } from "@/lib/intraop-event-mutations"
import { notify } from "@/lib/notify"
import { formatMessage } from "@/i18n/locale"
import { usePreferences } from "@/lib/preferences-context"
import { resolveRowStamp, type RowStamp } from "@/lib/intraop-stamp"
import { timelineCodeMessageKey, timelineRefusalMessageKey } from "@/lib/intraop-timeline-refusal"
import {
  intraopCascadeDeleteIds,
  newIntraopTimelineIssues,
  stampEnteredEvents,
} from "@lospor/core/intraop-commands"

const UNDO_BAR_MS = 15_000
/** What a dose change in a cell sets, for an infusion, a fluid, an agent, the gases and the jet. */
const DOSE_CONFLICT_FIELDS = ["value", "rate", "volumeRateMlPerHour", "percent", "n2o", "fgf", "fio2", "concentration"]

type SyncState = "saved" | "saving" | "failed" | "offline"

type UseIntraopEventPersistenceArgs = {
  caseId: string
  entryTs: string | null
  setEntryTs: Dispatch<SetStateAction<string | null>>
  log: LogEvent[]
  logRef: MutableRefObject<LogEvent[]>
  startRef: MutableRefObject<Date | null>
  legacyWebLogNeedsSyncRef: MutableRefObject<boolean>
  baseIntraopUpdatedAtRef: MutableRefObject<string | null>
  enqueueEventSave: <T>(operation: () => Promise<T>) => Promise<T>
  setLog: Dispatch<SetStateAction<LogEvent[]>>
  setTimetable: Dispatch<SetStateAction<TimetableData>>
  setElapsedMs: Dispatch<SetStateAction<number>>
  setSyncState: Dispatch<SetStateAction<SyncState>>
  setLastSavedAt: Dispatch<SetStateAction<string | null>>
  setPendingCount: Dispatch<SetStateAction<number>>
  noteVitalsRef: MutableRefObject<() => void>
  /** Rebuilds running items from the saved log after an entry is refused. */
  resyncActiveRef?: MutableRefObject<() => void>
  /** The case end once ended: the chart is then read at the end. */
  endedAtRef?: MutableRefObject<Date | null>
  /** Another device holds the case: nothing is written until this one takes over. */
  watchingRef?: MutableRefObject<boolean>
}

/** Runs just before a delete is undone: the entries coming back and their new ids; returns them as they should be saved. */
export type BeforeRestore = (restored: LogEvent[], newIds: ReadonlyMap<string, string>) => LogEvent[]

export function useIntraopEventPersistence({
  caseId,
  entryTs,
  setEntryTs,
  log: _log,
  logRef,
  startRef,
  legacyWebLogNeedsSyncRef,
  baseIntraopUpdatedAtRef,
  enqueueEventSave: _enqueueEventSave,
  setLog,
  setTimetable,
  setElapsedMs,
  setSyncState,
  setLastSavedAt,
  setPendingCount,
  noteVitalsRef,
  resyncActiveRef,
  endedAtRef,
  watchingRef,
}: UseIntraopEventPersistenceArgs) {
  const { t, tc, language } = usePreferences()
  const [undoEv, setUndoEv] = useState<LogEvent | null>(null)
  // What a clinician's last delete took off the chart, for its Undo (9.14.2).
  const [removedEvents, setRemovedEvents] = useState<LogEvent[] | null>(null)
  const beforeRestoreRef = useRef<BeforeRestore | null>(null)

  // "… added · Undo" goes by itself after a while: left there, it pushed the table down until somebody closed it.
  useEffect(() => {
    if (!undoEv && !removedEvents) return
    const timer = setTimeout(() => { setUndoEv(null); setRemovedEvents(null) }, UNDO_BAR_MS)
    return () => clearTimeout(timer)
  }, [undoEv, removedEvents])

  // The server refused an entry by a timeline rule (10.9.0): the clinician is told why in a dialog, and the entry leaves the
  // chart, as on the web. A refusal for another reason stays in the refused list above the chart.
  useEffect(() => onEventRefused(({ caseId: refusedCase, eventId, code, kind }) => {
    if (refusedCase !== caseId) return
    const key = timelineCodeMessageKey(code)
    if (!key) return
    notify(tc("refusedTitle"), tc(key))
    // A refused edit or batch is not a deletion: the server still holds the entry as it was, and the case'''s live refresh brings
    // it back. Only a new entry the server never took leaves the chart here, and what runs is read again without it.
    if (kind !== "add") return
    const next = logRef.current.filter(event => event.id !== eventId)
    if (next.length === logRef.current.length) return
    logRef.current = next
    setLog(next)
    if (startRef.current) setTimetable(eventsToTimetable(next, roundDown5Min(startRef.current), serverNow(), endedAtRef?.current))
    resyncActiveRef?.current()
  }), [caseId, endedAtRef, logRef, resyncActiveRef, setLog, setTimetable, startRef, tc])

  function seedLegacyRevision(): void {
    if (
      autosaveManager.getRevision(caseId, "intraop") == null &&
      baseIntraopUpdatedAtRef.current
    ) {
      autosaveManager.setRevision(caseId, "intraop", baseIntraopUpdatedAtRef.current)
    }
  }

  async function updateVisibleSyncState(silent = false): Promise<boolean> {
    const pending = await loadPendingIntraopEvents<LogEvent>(caseId)
    const mutations = await autosaveManager.eventMutations.load(caseId)
    const state = autosaveManager.getState(caseId)
    const pendingCount = pending.length + mutations.length
    setPendingCount(pendingCount)
    const saved = pendingCount === 0 && state.status !== "failed"
    setSyncState(saved ? "saved" : state.status === "queued" ? "offline" : "failed")
    if (saved) {
      setLastSavedAt(caseClockOf(serverNow()))
      setLog((current) => stripIntraopLogSyncStatuses(current) as LogEvent[])
      if (!silent) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    }
    return saved
  }

  async function migrateLegacyLog(events: LogEvent[]): Promise<void> {
    if (!legacyWebLogNeedsSyncRef.current) return
    for (const event of [...events].reverse()) {
      await autosaveManager.stageEventMutation({
        operationId: uid(),
        caseId,
        kind: "event.upsert",
        eventId: event.id,
        event: serializeIntraopEventForServer(event) as Record<string, unknown>,
        baseRevision: autosaveManager.getRevision(caseId, "intraop"),
        queuedAt: serverNow().toISOString(),
      })
    }
    legacyWebLogNeedsSyncRef.current = false
  }

  /**
   * The Core timeline rules refuse an entry (a stop before its start, a vital
   * in the future, ...). Only problems the edit introduces count, so an older
   * record that already breaks a rule stays editable.
   */
  /**
   * Watching mode is read-only, as on the web. It only blocked End case and
   * the attention answers, so a watching phone still planned rate changes and
   * added entries over the device holding the case (1.4.14 appliance test).
   */
  function refusedWhileWatching(silent = false): boolean {
    if (!watchingRef?.current) return false
    if (!silent) {
      notify(t("watchingMode"), t("watchingNoEdits"))
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    }
    resyncActiveRef?.current()
    return true
  }

  function refused(before: LogEvent[], after: LogEvent[]): boolean {
    const messageKey = timelineRefusalMessageKey(newIntraopTimelineIssues(before, after, { now: serverNow() }))
    if (!messageKey) return false
    notify(tc("timelineRefusedTitle"), tc(messageKey))
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    resyncActiveRef?.current()
    return true
  }

  // Returns null when the timeline rules refuse the entry; nothing is saved.
  async function save(
    partial: Omit<LogEvent, "id" | "ts"> & { id?: LogEvent["id"] },
    tsOverride?: string | RowStamp,
    silent = false,
  ): Promise<LogEvent | null> {
    if (refusedWhileWatching(silent)) return null
    seedLegacyRevision()
    const chartStart = startRef.current ? roundDown5Min(startRef.current) : null
    const ts = typeof tsOverride === "string"
      ? tsOverride
      : resolveRowStamp(tsOverride ? tsOverride.rowTs : entryTs, chartStart, undefined, startRef.current)
    // 10.8.0: a dose change in the cell the item started in edits the start; in a cell with a change, that
    // change (Core's rule, the same as the web chart). Nothing is written twice and nothing is dated before its start.
    const inPlace = chartStart ? editDoseInCell(logRef.current, partial, ts, chartStart) : null
    if (inPlace) {
      const before = logRef.current
      const opened = entryBaseline.log
      const edited = inPlace.find((item, index) => item !== before[index])
      setEntryTs(null)
      if (!edited) return null
      // Another person set this rate while the sheet was open: which one stays is asked. Theirs may be a change that was
      // not there yet when it opened.
      const saved = opened ? await resolveEdit({
        id: edited.id, opened: opened.find(item => item.id === edited.id) ?? { id: edited.id, type: edited.type, ts: edited.ts } as LogEvent,
        stored: before.find(item => item.id === edited.id), edited, fields: DOSE_CONFLICT_FIELDS, language,
      }) : edited
      await syncLog(logRef.current.map(item => item.id === saved.id ? saved : item))
      if (saved !== edited) resyncActiveRef?.current()
      return saved
    }
    const event: LogEvent = {
      id: partial.id ?? uid(),
      ts,
      // When it was entered, beside when it happened: a stop dated ahead of
      // its entry is asked about when its time comes (9.13.0).
      recordedAt: serverNow().toISOString(),
      syncStatus: "pending",
      ...partial,
    }
    if (refused(logRef.current, [event, ...logRef.current])) {
      setEntryTs(null)
      return null
    }
    // An existing logical event can receive its structured airway/vascular
    // patch after the clinician finishes the inline panel. Keep one optimistic
    // row locally; the server stores the same id as a new version and the
    // active projection likewise exposes one row.
    const next = logRef.current.some(item => item.id === event.id)
      ? logRef.current.map(item => item.id === event.id ? event : item)
      : [event, ...logRef.current]
    // ROSC or Death logged from anywhere spreads the doses tapped during that arrest (10.2.0).
    const respace = arrestEndRespace(logRef.current as never, next as never)
    logRef.current = next
    setLog(next)
    setSyncState("saving")

    if (!startRef.current) {
      startRef.current = new Date(event.ts)
      setElapsedMs(0)
    }
    setTimetable(eventsToTimetable(next, roundDown5Min(startRef.current), serverNow(), endedAtRef?.current))

    try {
      await migrateLegacyLog(next)
      await autosaveManager.appendEvent(caseId, event)
      const saved = await updateVisibleSyncState(silent)
      setLog((current) => saved
        ? markIntraopEventSynced(current, event.id) as LogEvent[]
        : markIntraopEventFailed(current, event.id) as LogEvent[])
      if (!silent) {
        setRemovedEvents(null)
        setUndoEv(saved ? serializeIntraopEventForServer(event) as LogEvent : { ...event, syncStatus: "failed" })
        if (event.type === "vital") noteVitalsRef.current()
      }
    } catch {
      setLog((current) => markIntraopEventFailed(current, event.id) as LogEvent[])
      setSyncState("failed")
      if (!silent) {
        setRemovedEvents(null)
        setUndoEv({ ...event, syncStatus: "failed" })
        notify(t("savedLocally"), tc("eventSavedLocalRetry"))
      }
    }
    setEntryTs(null)
    if (respace.update.length) await syncLog(applyIntraopEventOps(logRef.current as never, respace) as LogEvent[])
    return event
  }

  async function syncLog(edited: LogEvent[]): Promise<boolean> {
    if (refusedWhileWatching()) return false
    seedLegacyRevision()
    // The log as last written, not as last rendered: an answer or an End case
    // step can edit right after a save, before the screen re-renders, and a
    // diff against the rendered log re-sent the entry just saved.
    const previousLog = logRef.current
    // Readings copied from one that is removed or corrected follow it (10.18.0).
    edited = followAutoFilledCopies(previousLog, edited) as LogEvent[]
    // ROSC or Death added or moved in an edit spreads the doses tapped during that arrest (10.2.0).
    const respace = arrestEndRespace(previousLog as never, edited as never)
    if (respace.update.length) edited = applyIntraopEventOps(edited as never, respace) as LogEvent[]
    if (refused(previousLog, edited)) return false
    // Re-timed events get a new entry time; a moved stop is a new guess.
    const newLog = stampEnteredEvents(previousLog, edited, serverNow())
    logRef.current = newLog
    setLog(newLog)
    if (startRef.current) {
      setTimetable(eventsToTimetable(newLog, roundDown5Min(startRef.current), serverNow(), endedAtRef?.current))
    }
    setSyncState("saving")

    try {
      const mutations = planEventMutations(previousLog, newLog)
      if (mutations.length > 1) {
        await autosaveManager.stageEventMutation({
          operationId: uid(),
          caseId,
          kind: "event.batch",
          eventId: `mobile-batch-${uid()}`,
          ops: {
            add: mutations
              .filter((mutation): mutation is Extract<typeof mutation, { kind: "event.upsert" }> => mutation.kind === "event.upsert")
              .map(mutation => mutation.event),
            update: [],
            remove: mutations
              .filter((mutation): mutation is Extract<typeof mutation, { kind: "event.delete" }> => mutation.kind === "event.delete")
              .map(mutation => mutation.eventId),
          },
          baseRevision: autosaveManager.getRevision(caseId, "intraop"),
          queuedAt: serverNow().toISOString(),
        })
      } else for (const mutation of mutations) {
        await autosaveManager.stageEventMutation({
          operationId: uid(),
          caseId,
          ...mutation,
          baseRevision: autosaveManager.getRevision(caseId, "intraop"),
          queuedAt: serverNow().toISOString(),
        })
      }
      legacyWebLogNeedsSyncRef.current = false
      const saved = await updateVisibleSyncState()
      if (!saved) notify(t("savedLocally"), tc("changeSyncWhenOnline"))
    } catch {
      setSyncState("failed")
      notify(t("savedLocally"), tc("changeSavedLocalRetry"))
    }
    return true
  }

  async function retryPendingEvents() {
    seedLegacyRevision()
    setSyncState("saving")
    try {
      await migrateLegacyLog(logRef.current)
      await autosaveManager.flushCase(caseId)
      const saved = await updateVisibleSyncState()
      if (!saved) {
        const pending = await loadPendingIntraopEvents<LogEvent>(caseId)
        notify(
          tc("stillOffline"),
          pending.length === 1
            ? tc("oneEventWaiting")
            : formatMessage(tc("eventsWaiting"), { count: pending.length }),
        )
      }
    } catch {
      setSyncState("failed")
      notify(tc("stillOffline"), tc("changesSafeOnDevice"))
    }
  }

  // Deleting a start takes its changes and its stop with it (Core rule).
  // Every deletion is staged through the autosave manager, which decides
  // under the case's write lock (9.13.0): an entry that never left the device
  // is cancelled there, and one being sent right now is deleted after it
  // arrives. This used to edit the unsent queue itself, outside that lock --
  // so an entry queued meanwhile could be wiped from the queue, and an entry
  // deleted mid-send was saved anyway and came back on the next reload.
  async function removeEvent(event: LogEvent) {
    const current = logRef.current
    const ids = new Set(intraopCascadeDeleteIds(current, event.id))
    ids.add(event.id)
    await syncLog(current.filter((item) => !ids.has(item.id)))
  }

  // A clinician's delete offers Undo, as an add does (9.14.2). Internal
  // removals -- an add's own Undo, Resume, End case -- go through removeEvent.
  // `beforeRestore` puts back what else went with the entry (an airway device), told the new ids first.
  async function deleteEvent(event: LogEvent, beforeRestore?: BeforeRestore) {
    const { kept, removed } = removalOf(logRef.current, event)
    if (!(await syncLog(kept))) return
    setUndoEv(null)
    beforeRestoreRef.current = beforeRestore ?? null
    setRemovedEvents(removed)
  }

  async function undoRemoval() {
    if (!removedEvents) return
    let back = restoreRemoved(logRef.current, removedEvents, uid)
    const beforeRestore = beforeRestoreRef.current
    beforeRestoreRef.current = null
    if (beforeRestore) {
      const restored = back.slice(-removedEvents.length)
      const newIds = new Map(removedEvents.map((event, index) => [event.id, restored[index]!.id]))
      back = [...back.slice(0, -removedEvents.length), ...beforeRestore(restored, newIds)]
    }
    setRemovedEvents(null)
    await syncLog(back)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }

  async function undoLastEvent() {
    if (!undoEv) return
    await removeEvent(undoEv)
    setUndoEv(null)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {})
  }

  function stampFor(rowTs?: string | null): string {
    return resolveRowStamp(rowTs, startRef.current ? roundDown5Min(startRef.current) : null, undefined, startRef.current)
  }

  return {
    save,
    stampFor,
    syncLog,
    retryPendingEvents,
    removeEvent,
    deleteEvent,
    undoLastEvent,
    undoEv,
    setUndoEv,
    /** The last delete, for the timetable's Undo bar; null when there is none. */
    removalUndo: removedEvents
      ? { events: removedEvents, undo: undoRemoval, dismiss: () => setRemovedEvents(null) }
      : null,
  }
}
