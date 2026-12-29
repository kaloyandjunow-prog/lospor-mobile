import type { SaveIntraopEvent } from "@/lib/intraop-stamp"
import { useState, type Dispatch, type SetStateAction } from "react"

import { actionSheet, confirmAction, notify } from "@/lib/notify"
import { formatTs } from "@/lib/intraop-format"
import { applyIntraopEventEdit, editedAmount, intraopEventEditDraft } from "@/lib/intraop-event-edit"
import { buildIntraopEventActions, repeatDrugEventPayload } from "@/lib/intraop-event-actions"
import { dispatchRowQuickAdd, slotIsoTimestamp, type RowQuickAddAction } from "@/lib/intraop-row-quick-add"
import { resolveEdit } from "@/lib/edit-conflict-ask"
import type { LogEvent } from "@/lib/intraop-log-event"
import { usePreferences } from "@/lib/preferences-context"
import { formatMessage } from "@/i18n/locale"
import { jetSheet } from "@/lib/jet-sheet"
import { isTourniquetLabel, tourniquetSheet } from "@/lib/tourniquet-sheet"

type EventLabel = (ev: LogEvent) => { text: string }

type UseIntraopEventActionsArgs = {
  log: LogEvent[]
  save: SaveIntraopEvent
  syncLog: (newLog: LogEvent[]) => Promise<boolean>
  removeEvent: (ev: LogEvent, sync?: boolean) => Promise<void>
  eventLabel: EventLabel
  cancelLabel: string
  chartStart: Date
  openVitals: (mode: "full" | "bp", ts: string) => void
  openDrug: (ts: string) => void
  openInfusion: (ts: string) => void
  openFluid: (ts: string) => void
  openAgent: (ts: string) => void
  openGasSettings: (ts: string) => void
  openLabs: (ts: string) => void
  setSlotTs: Dispatch<SetStateAction<Date | null>>
  slotTs: Date | null
  setSlotOpen: Dispatch<SetStateAction<boolean>>
  /** A typed clock time as the instant it means in this case (10.9.0). */
  instantOf?: (hhmm: string) => string | null
  /** An edited entry's new time, nearest its own (10.9.0); without it, instantOf. */
  instantNear?: (hhmm: string, reference: string) => string | null
  /** The case zone: the editor shows an entry's time on the hospital's clock (10.9.0). */
  timeZone?: string | null
}

export function useIntraopEventActions({
  log,
  save,
  syncLog,
  removeEvent,
  eventLabel,
  cancelLabel,
  chartStart,
  openVitals,
  openDrug,
  openInfusion,
  openFluid,
  openAgent,
  openGasSettings,
  openLabs,
  setSlotTs,
  slotTs,
  setSlotOpen,
  instantOf,
  instantNear,
  timeZone,
}: UseIntraopEventActionsArgs) {
  const { tc, language } = usePreferences()
  const [editOpen, setEditOpen] = useState(false)
  const [editEv, setEditEv] = useState<LogEvent | null>(null)
  const [editDose, setEditDose] = useState("")
  const [editTime, setEditTime] = useState("")


  /** 10.8.0: the menu's Edit opens the editor at once -- dose and time for a drug, the time otherwise (as on the web). */
  function editEvent(ev: LogEvent) {
    const draft = intraopEventEditDraft(ev, timeZone)
    setEditEv(ev)
    setEditDose(draft.dose)
    setEditTime(draft.time)
    setEditOpen(true)
  }

  function eventActions(ev: LogEvent) {
    const openEdit = () => editEvent(ev)
    const actions = buildIntraopEventActions({
      event: ev,
      cancelLabel,
      repeatDrug: () => save(repeatDrugEventPayload(ev)),
      editEvent: openEdit,
      deleteEvent: () => removeEvent(ev),
      labels: {
        repeatDose: tc("repeatDose"),
        editDoseAndTime: tc("editDoseAndTime"),
        editTimeOnly: tc("editTimeOnly"),
        deleteLabel: tc("deleteLabel"),
      },
    })
    actionSheet(eventLabel(ev).text, formatTs(ev.ts), actions)
  }

  function confirmEdit() {
    if (!editEv) return
    // The time is checked only when it was changed: a dose-only edit keeps the entry where it is (10.9.0).
    const timeChanged = editTime.trim() !== intraopEventEditDraft(editEv, timeZone).time
    // A changed time is the moment nearest the entry's own, so an entry is never moved a whole day in a long case.
    const editedInstant = instantNear ? (hhmm: string) => instantNear(hhmm, editEv.ts) : instantOf
    // A changed time that belongs to no day of the case -- before its start, after its end or after now -- is refused in
    // words, and the editor stays open.
    if (timeChanged && editedInstant && /^\d{1,2}:\d{2}$/.test(editTime.trim()) && editedInstant(editTime.trim().padStart(5, "0")) === null) {
      notify(tc("editTimeOnly"), tc("timelineOutsideCase"))
      return
    }
    const newLog = timeChanged
      ? applyIntraopEventEdit(log, editEv.id, editTime, editDose, editedInstant)
      : log.map(event => event.id === editEv.id ? { ...event, ...editedAmount(event, editDose) } : event)
    const edited = newLog.find(event => event.id === editEv.id)
    setEditOpen(false)
    setEditEv(null)
    if (!edited) { void syncLog(newLog); return }
    void resolveEdit({ id: editEv.id, opened: editEv, stored: log.find(event => event.id === editEv.id), edited, fields: ["dose", "bagVolumeMl", "ts"], language, timeZone })
      .then(saved => syncLog(log.map(event => event.id !== saved.id ? event
        : saved.bolus && saved.bagVolumeMl != null ? { ...saved, volume: String(saved.bagVolumeMl) } : saved)))
  }

  function promptDelete(ev: LogEvent) {
    void confirmAction(
      tc("deleteEventTitle"),
      formatMessage(tc("removeEventQuestion"), { name: eventLabel(ev).text }),
      { destructive: true, confirmLabel: tc("deleteLabel"), cancelLabel },
    )
      .then(ok => {
        if (ok) removeEvent(ev)
      })
  }

  function openRowQuickAdd(col: number, action: RowQuickAddAction) {
    dispatchRowQuickAdd(chartStart, col, action, {
      openVitals,
      openDrug,
      openInfusion,
      openFluid,
      openAgent,
      openGasSettings,
      openJet: ts => jetSheet.open(ts),
      openLabs,
      openEvent: date => {
        setSlotTs(date)
        setSlotOpen(true)
      },
    })
  }

  function openSlotEvent(ev: { label: string; color: string }, isComplication = false, suggestion?: string) {
    const ts = slotIsoTimestamp(slotTs)
    // A complication is one timed entry (10.1.0): on the timeline at the time
    // tapped, and in the complications list and the event log from that same
    // entry. Before 10.1.0 it went to the list only, without a time.
    if (isComplication) {
      void save({ type: "complication", label: ev.label, color: "#ef4444", complicationSource: "timeline" }, ts ?? undefined)
      setSlotOpen(false)
      return
    }
    // 10.2.0: a tourniquet asks where on the body first.
    if (ts && isTourniquetLabel(ev.label)) {
      tourniquetSheet.open({ ts, label: ev.label, color: ev.color })
      setSlotOpen(false)
      return
    }
    save({ type: "clinical_event", label: ev.label, color: ev.color, ...(suggestion ? { suggestion } : {}) }, ts ?? undefined)
    setSlotOpen(false)
  }

  return {
    editOpen,
    setEditOpen,
    editEv,
    setEditEv,
    editDose,
    setEditDose,
    editTime,
    setEditTime,
    eventActions,
    editEvent,
    confirmEdit,
    promptDelete,
    openRowQuickAdd,
    openSlotEvent,
  }
}
