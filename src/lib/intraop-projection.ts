import type { TimetableData } from "@/components/IntraopTimetable"
import { caseClockOf } from "./case-clock"
import { intraopClockSpanEnd } from "@lospor/core/intraop-commands"
import { serverNow } from "@/lib/server-clock"
import type { LogEvent } from "@/lib/intraop-log-event"
import {
  INTRAOP_COLUMN_MS,
  intraopColumnForInstant,
  intraopInstantForColumn,
  projectIntraopEvents,
  reverseProjectIntraop,
  roundDownToIntraopColumn,
} from "@lospor/core/intraop-engine"
import { parseLegacyKeyEvents } from "@lospor/core/intraop-types"

// Mobile keeps its newest-first log convention at this adapter boundary.
// Core owns the clinical projection itself and sorts events deterministically.
export function eventsToTimetable(
  log: LogEvent[],
  startTs: Date,
  now?: Date,
  endedAt?: Date | string | null,
): TimetableData {
  // Read at now, or at the case end once ended (Core): running items end in
  // that row, and items continued postoperatively stop there.
  const projected = projectIntraopEvents(log, {
    start: startTs,
    openThrough: now,
    endedAt: endedAt ?? null,
  })
  return {
    ...projected,
    infusions: projected.infusions.map(infusion => ({
      ...infusion,
      rate: String(infusion.rate),
      rateChanges: infusion.rateChanges?.map(change => ({
        ...change,
        rate: String(change.rate),
      })),
    })),
  }
}

export function eventCol(ev: LogEvent, startTs: Date): number {
  return intraopColumnForInstant(ev.ts, startTs)
}

export function computeVerticalTimetableWindow(
  log: LogEvent[],
  timetable: TimetableData,
  chartStart: Date,
  now = serverNow(),
): {
  currentCol: number
  nowSlotPercent: number
  eventRows: Record<number, LogEvent[]>
  lastEventCol: number
  chartRows: number[]
} {
  const currentCol = Math.max(
    0,
    Math.floor((now.getTime() - chartStart.getTime()) / INTRAOP_COLUMN_MS),
  )
  const nowSlotPercent = Math.max(
    3,
    Math.min(
      97,
      (((now.getTime() - chartStart.getTime()) % INTRAOP_COLUMN_MS)
        / INTRAOP_COLUMN_MS) * 100,
    ),
  )
  const eventRows = log.reduce<Record<number, LogEvent[]>>((acc, ev) => {
    const col = eventCol(ev, chartStart)
    if (!acc[col]) acc[col] = []
    acc[col].push(ev)
    return acc
  }, {})
  const lastEventCol = Math.max(0, ...log.map(ev => eventCol(ev, chartStart)))
  const maxProjectedCol = Math.max(
    currentCol + 6,
    lastEventCol + 6,
    ...timetable.infusions.map(infusion => infusion.endCol + 1),
    ...timetable.fluids.map(fluid => fluid.endCol + 1),
    ...timetable.agents.map(agent => agent.endCol + 1),
    // A planned stop lies past its bar; its row must exist to be seen.
    ...[...timetable.infusions, ...timetable.fluids, ...timetable.agents]
      .map(item => (item.plannedStopCol ?? 0) + 1),
  )
  const chartRows = Array.from(
    { length: Math.max(12, maxProjectedCol + 1) },
    (_, col) => col,
  )
  return {
    currentCol,
    nowSlotPercent,
    eventRows,
    lastEventCol,
    chartRows,
  }
}

export function loadedTimetableStateFromLog(
  log: LogEvent[],
  now = serverNow(),
  trustedStart: Date | null = null,
  endedAt: Date | null = null,
): {
  startDate: Date | null
  elapsedMs: number
  timetable: TimetableData | null
  columnCount: number
} {
  if (log.length === 0 && !trustedStart) {
    return {
      startDate: null,
      elapsedMs: 0,
      timetable: null,
      columnCount: 12,
    }
  }
  const oldestTimestamp = log.length > 0
    ? Math.min(...log.map(event => new Date(event.ts).getTime()))
    : null
  const startDate = trustedStart ?? new Date(oldestTimestamp!)
  const roundedStart = roundDown5Min(startDate)
  // An ended case lasted until its end: the header showed "+ 40h 42m" on a
  // 31-minute case reopened two days later (1.4.13 appliance test).
  const clock = endedAt ?? now
  const elapsedMs = Math.max(0, clock.getTime() - startDate.getTime())
  // An open case is drawn to now, but the clock alone stops stretching the chart 48 hours after the start (10.9.0): a case charted
  // afterwards from days back does not draw hundreds of empty columns. An entry charted later still gives it its length.
  let latestEntry: number | null = null
  for (const event of log) {
    const at = new Date(event.ts).getTime()
    if (Number.isFinite(at) && at <= now.getTime() && (latestEntry == null || at > latestEntry)) latestEntry = at
  }
  const chartSpanEnd = endedAt ? clock.getTime() : intraopClockSpanEnd(startDate, now, latestEntry)
  return {
    startDate,
    elapsedMs,
    timetable: log.length > 0 ? eventsToTimetable(log, roundedStart, now, endedAt) : null,
    columnCount: Math.max(
      12,
      Math.ceil(Math.max(0, chartSpanEnd - roundedStart.getTime()) / INTRAOP_COLUMN_MS) + 12,
    ),
  }
}

export function loadedTimetableStateFromLegacySnapshot(value: unknown): {
  startDate: null
  elapsedMs: 0
  timetable: TimetableData
  columnCount: number
} | null {
  const parsed = parseLegacyKeyEvents(value)
  const timetable: TimetableData = {
    vitals: parsed.vitals ?? [],
    drugs: parsed.drugs ?? [],
    fluids: parsed.fluids ?? [],
    fluidTotals: parsed.fluidTotals ?? [],
    infusions: parsed.infusions ?? [],
    agents: parsed.agents ?? [],
    gasSettings: parsed.gasSettings ?? [],
    clinicalEvents: parsed.clinicalEvents ?? [],
    positions: parsed.positions ?? [],
    phases: parsed.phases ?? [],
  }
  const columns = [
    timetable.vitals.length,
    ...timetable.drugs.map(item => item.colIdx + 1),
    ...timetable.fluids.map(item => item.endCol + 1),
    ...timetable.infusions.map(item => item.endCol + 1),
    ...timetable.agents.map(item => item.endCol + 1),
    ...(timetable.gasSettings ?? []).map(item => item.endCol + 1),
    ...(timetable.clinicalEvents ?? []).map(item => item.colIdx + 1),
    ...(timetable.positions ?? []).map(item => item.startCol + 1),
    ...(timetable.phases ?? []).map(item => item.startCol + 1),
  ]
  if (Math.max(...columns) === 0) return null
  return {
    startDate: null,
    elapsedMs: 0,
    timetable,
    columnCount: Math.max(12, ...columns),
  }
}

export function timeAtCol(startTs: Date, col: number): Date {
  return intraopInstantForColumn(startTs, col)
}

/** On the case's clock (10.13.2), not the device's. */
export function formatDateHHMM(d: Date): string {
  return caseClockOf(d)
}

/**
 * The row time a sheet or note names, when the row is after now: what is
 * entered there is planned for then. Null for now and the past.
 */
export function plannedRowTime(ts: string | null | undefined, now = serverNow()): string | null {
  if (!ts) return null
  const at = new Date(ts)
  return at.getTime() > now.getTime() ? formatDateHHMM(at) : null
}

export function hhmmFromStoredTime(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null
  if (/^\d{2}:\d{2}$/.test(value)) return value
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`
}

export function caseDateForHHMM(hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number)
  const d = new Date()
  d.setHours(h || 0, m || 0, 0, 0)
  if (d.getTime() - Date.now() > INTRAOP_COLUMN_MS) d.setDate(d.getDate() - 1)
  return d
}

export function eventTimeForCol(startTs: Date, col: unknown): string {
  const n = typeof col === "number" && Number.isFinite(col) ? col : 0
  return timeAtCol(startTs, Math.max(0, n)).toISOString()
}

export function numOrUndefined(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return undefined
}

export function hasAnyValue(
  value: Record<string, unknown>,
  keys: string[],
): boolean {
  return keys.some(key => value[key] != null && value[key] !== "")
}

// Core emits chronological events. Mobile stores and renders newest first.
export function webTimetableToLog(
  value: unknown,
  startTs: Date,
): LogEvent[] {
  return reverseProjectIntraop(
    parseLegacyKeyEvents(value),
    startTs,
  ).reverse()
}

export function roundDown5Min(d: Date): Date {
  return roundDownToIntraopColumn(d)
}

export function safeTimetableScrollIndex(
  targetCol: number,
  rowCount: number,
): number {
  return Math.min(targetCol, rowCount - 1)
}

export function timetableTabInitialScrollTarget(
  lastEventCol: number,
  currentCol: number,
  rowCount: number,
): number {
  return lastEventCol < currentCol - 6
    ? Math.min(lastEventCol + 3, rowCount - 1)
    : Math.min(currentCol, rowCount - 1)
}

/**
 * Where the chart tab opens: a live case at now (or just after its last entry,
 * when that is well before now); an ended case with its end row at the bottom
 * of the screen, so what shows is the case and not the empty rows after it.
 */
export function timetableTabOpeningScroll(
  lastEventCol: number,
  clockCol: number,
  rowCount: number,
  ended: boolean,
): { index: number; viewPosition: number } {
  return ended
    ? { index: safeTimetableScrollIndex(clockCol, rowCount), viewPosition: 1 }
    : { index: timetableTabInitialScrollTarget(lastEventCol, clockCol, rowCount), viewPosition: 0.35 }
}

export function pickVitalsForColumn(
  log: LogEvent[],
  start: Date | null,
  ts?: string | null,
  now: Date = new Date(),
): { existing?: LogEvent; carryForward?: LogEvent } {
  if (start == null) return {}
  // Rows stand on whole five minutes, so cells are counted from there and not from the minute the case began: a case
  // begun at 11:42 opened its 12:10 row empty over the reading of 12:12, and saving wrote a second one (2026-12-29).
  const startMs = roundDown5Min(start).getTime()
  const colOf = (value: string) =>
    Math.floor((new Date(value).getTime() - startMs) / INTRAOP_COLUMN_MS)
  // Opened without a cell (from "now" or Monitoring) it is now's cell: a reading already there
  // is edited, not doubled (bug found 2026-11-21: two readings in one cell).
  const targetCol = colOf(ts ?? now.toISOString())

  let existing: LogEvent | undefined
  let carryForward: LogEvent | undefined
  let carryCol = -1
  for (const event of log) {
    if (event.type !== "vital") continue
    const currentCol = colOf(event.ts)
    if (currentCol === targetCol) {
      if (!existing) existing = event
    } else if (currentCol < targetCol && currentCol > carryCol) {
      carryCol = currentCol
      carryForward = event
    }
  }
  return { existing, carryForward }
}
