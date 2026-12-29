import { describe, expect, it } from "vitest"
import {
  eventsToTimetable, webTimetableToLog, roundDown5Min, eventCol,
  hhmmFromStoredTime, numOrUndefined, hasAnyValue, computeVerticalTimetableWindow,
  loadedTimetableStateFromLog,
  safeTimetableScrollIndex,
  timetableTabInitialScrollTarget,
  timetableTabOpeningScroll,
  pickVitalsForColumn,
} from "./intraop-projection"
import type { LogEvent } from "@/lib/intraop-log-event"

const START = new Date("2026-01-01T08:00:00.000Z")
const at = (mins: number) => new Date(START.getTime() + mins * 60_000).toISOString()
const ev = (e: Partial<LogEvent>): LogEvent => e as LogEvent

describe("eventsToTimetable", () => {
  it("places a vital at the right 5-minute column", () => {
    const tt = eventsToTimetable([ev({ type: "vital", ts: at(10), heartRate: 70 })], START)
    expect(tt.vitals[2]).toMatchObject({ heartRate: 70 })
  })

  it("projects a drug at its column", () => {
    const tt = eventsToTimetable([ev({ type: "drug", ts: at(5), name: "Propofol", dose: "100", unit: "mg" })], START)
    expect(tt.drugs[0]).toMatchObject({ colIdx: 1, name: "Propofol", dose: "100", unit: "mg" })
  })

  it("captures an infusion start→stop span at its initial rate, with rate changes", () => {
    const log = [ // newest-first
      ev({ type: "infusion_stop", ts: at(20), infId: "i1" }),
      ev({ type: "infusion_rate", ts: at(10), infId: "i1", rate: "8" }),
      ev({ type: "infusion_start", ts: at(0), infId: "i1", name: "Noradrenaline", rate: "5", unit: "mcg/min", color: "#f00" }),
    ]
    const tt = eventsToTimetable(log, START)
    expect(tt.infusions[0]).toMatchObject({ id: "i1", rate: "5", startCol: 0, endCol: 4 })
    expect(tt.infusions[0].rateChanges?.[0]).toMatchObject({ col: 2, rate: "8" })
  })

  // 1.4.9: a running item ends in the now row, inclusive, never one past it
  // (the extra column also overcounted infusion totals by five minutes).
  it("ends an open infusion in the now-marker row", () => {
    const now = new Date(START.getTime() + 30 * 60_000)
    const tt = eventsToTimetable([ev({ type: "infusion_start", ts: at(0), infId: "i1", name: "X", rate: "5", unit: "u", color: "#0" })], START, now)
    expect(tt.infusions[0].endCol).toBe(6)
  })

  it("stops continued items at the case end, however late the chart is read", () => {
    const tt = eventsToTimetable(
      [ev({ type: "infusion_start", ts: at(0), infId: "i1", name: "X", rate: "5", unit: "u", color: "#0" })],
      START,
      new Date(START.getTime() + 600 * 60_000),
      new Date(START.getTime() + 45 * 60_000),
    )
    expect(tt.infusions[0].endCol).toBe(9)
  })
})

describe("webTimetableToLog", () => {
  it("converts vitals/drugs into newest-first log events", () => {
    const log = webTimetableToLog(
      { vitals: [null, { heartRate: 80 }], drugs: [{ colIdx: 0, name: "Fentanyl", dose: "100", unit: "mcg" }] },
      START,
    )
    expect(log.find(e => e.type === "vital")).toMatchObject({ heartRate: 80 })
    expect(log.find(e => e.type === "drug")).toMatchObject({ name: "Fentanyl", dose: "100", unit: "mcg" })
  })
})

describe("projection helpers", () => {
  it("eventCol / roundDown5Min / numOrUndefined / hasAnyValue / hhmmFromStoredTime", () => {
    expect(eventCol(ev({ ts: at(12) }), START)).toBe(2)
    expect(roundDown5Min(new Date("2026-01-01T08:07:30.000Z")).getMinutes() % 5).toBe(0)
    expect(numOrUndefined("3.5")).toBe(3.5)
    expect(numOrUndefined("")).toBeUndefined()
    expect(hasAnyValue({ a: "", b: 1 }, ["a", "b"])).toBe(true)
    expect(hasAnyValue({ a: "" }, ["a"])).toBe(false)
    expect(hhmmFromStoredTime("08:30")).toBe("08:30")
    expect(hhmmFromStoredTime("2026-01-01T08:30:00.000Z")).toBe("08:30")
  })

  it("computes safe timetable scroll targets", () => {
    expect(safeTimetableScrollIndex(5, 20)).toBe(5)
    expect(safeTimetableScrollIndex(30, 20)).toBe(19)

    expect(timetableTabInitialScrollTarget(2, 12, 20)).toBe(5)
    expect(timetableTabInitialScrollTarget(8, 12, 20)).toBe(12)
    expect(timetableTabInitialScrollTarget(30, 40, 20)).toBe(19)
  })
})

describe("computeVerticalTimetableWindow", () => {
  it("groups events by column and projects enough rows for now, events, and running bars", () => {
    const log = [
      ev({ id: "v2", type: "vital", ts: at(10) }),
      ev({ id: "d1", type: "drug", ts: at(5) }),
    ]
    const window = computeVerticalTimetableWindow(
      log,
      {
        vitals: [],
        drugs: [],
        fluids: [{ id: "f1", name: "Ringer", category: "", volume: "500", color: "#0", startCol: 1, endCol: 14 }],
        infusions: [],
        agents: [],
        gasSettings: [],
      },
      START,
      new Date(START.getTime() + 31 * 60_000),
    )

    expect(window.currentCol).toBe(6)
    expect(window.nowSlotPercent).toBe(20)
    expect(window.eventRows[1]).toHaveLength(1)
    expect(window.eventRows[2]).toHaveLength(1)
    expect(window.lastEventCol).toBe(2)
    expect(window.chartRows.at(-1)).toBe(15)
  })

  it("keeps a minimum twelve-row window and clamps now marker percent", () => {
    const early = computeVerticalTimetableWindow([], { vitals: [], drugs: [], fluids: [], infusions: [], agents: [], gasSettings: [] }, START, START)
    expect(early.chartRows).toHaveLength(12)
    expect(early.nowSlotPercent).toBe(3)

    const late = computeVerticalTimetableWindow([], { vitals: [], drugs: [], fluids: [], infusions: [], agents: [], gasSettings: [] }, START, new Date(START.getTime() + 4.95 * 60_000))
    expect(late.nowSlotPercent).toBe(97)
  })
})

describe("loadedTimetableStateFromLog", () => {
  it("returns empty defaults for empty logs", () => {
    expect(loadedTimetableStateFromLog([], START)).toEqual({
      startDate: null,
      elapsedMs: 0,
      timetable: null,
      columnCount: 12,
    })
  })

  it("derives start date, elapsed time, timetable, and column count from loaded log", () => {
    const log = [
      ev({ id: "latest", type: "drug", ts: at(10), name: "Fentanyl", dose: "50", unit: "mcg" }),
      ev({ id: "start", type: "clinical_event", ts: at(0), label: "Start" }),
    ]
    const state = loadedTimetableStateFromLog(log, new Date(START.getTime() + 30 * 60_000))

    expect(state.startDate?.toISOString()).toBe(at(0))
    expect(state.elapsedMs).toBe(30 * 60_000)
    expect(state.columnCount).toBe(18)
    expect(state.timetable?.drugs[0]).toMatchObject({ name: "Fentanyl", colIdx: 2 })
  })

  it("measures an ended case to its end, however long ago that was", () => {
    // A 31-minute case reopened two days later showed "+ 40h 42m" (1.4.13 appliance test).
    const log = [ev({ id: "start", type: "clinical_event", ts: at(0), label: "Start" })]
    const twoDaysLater = new Date(START.getTime() + 48 * 60 * 60_000)
    const state = loadedTimetableStateFromLog(log, twoDaysLater, null, new Date(START.getTime() + 31 * 60_000))

    expect(state.elapsedMs).toBe(31 * 60_000)
    expect(state.columnCount).toBe(19)
  })
})

describe("timetableTabOpeningScroll", () => {
  it("opens a live case at now, a third of the way down", () => {
    expect(timetableTabOpeningScroll(8, 12, 20, false)).toEqual({ index: 12, viewPosition: 0.35 })
    expect(timetableTabOpeningScroll(2, 12, 20, false)).toEqual({ index: 5, viewPosition: 0.35 })
  })

  it("opens an ended case with its end row at the bottom", () => {
    expect(timetableTabOpeningScroll(6, 6, 13, true)).toEqual({ index: 6, viewPosition: 1 })
    expect(timetableTabOpeningScroll(6, 30, 13, true)).toEqual({ index: 12, viewPosition: 1 })
  })
})

describe("pickVitalsForColumn — carry-forward and change-not-add", () => {
  // Columns are 5 min. Two vitals: one at col 0 (08:00), one at col 2 (08:10).
  const v0 = ev({ id: "v0", type: "vital", ts: at(0),  systolic: 120, diastolic: 80, heartRate: 88 })
  const v2 = ev({ id: "v2", type: "vital", ts: at(10), systolic: 110, diastolic: 70, heartRate: 95 })
  const drug = ev({ id: "d1", type: "drug", ts: at(5), name: "Propofol" })

  it("carries the previous cell forward into a new later cell", () => {
    // Open col 4 (08:20): the nearest earlier vital is v2 (col 2), not v0.
    const { existing, carryForward } = pickVitalsForColumn([v0, v2, drug], START, at(20))
    expect(existing).toBeUndefined()
    expect(carryForward?.id).toBe("v2")
  })

  it("carries forward the cell immediately before, not the first ever", () => {
    // Open col 1 (08:05): only v0 (col 0) is earlier; v2 (col 2) is later and
    // must be ignored. The old code returned the first array element regardless.
    const { carryForward } = pickVitalsForColumn([v0, v2], START, at(5))
    expect(carryForward?.id).toBe("v0")
  })

  it("does not depend on log array order", () => {
    // Same inputs, reversed order (as a DB round-trip might return them).
    const forward  = pickVitalsForColumn([v0, v2], START, at(20)).carryForward?.id
    const reversed = pickVitalsForColumn([v2, v0], START, at(20)).carryForward?.id
    expect(forward).toBe("v2")
    expect(reversed).toBe("v2")
  })

  it("returns the existing cell for editing, and it wins over carry-forward", () => {
    // Open col 2 (08:10) where v2 already sits: edit v2, don't carry v0 in.
    const { existing, carryForward } = pickVitalsForColumn([v0, v2], START, at(10))
    expect(existing?.id).toBe("v2")
    expect(carryForward?.id).toBe("v0")
  })

  it("has nothing to carry into the very first cell", () => {
    const { existing, carryForward } = pickVitalsForColumn([v0, v2], START, at(0))
    expect(existing?.id).toBe("v0")   // editing the first cell
    expect(carryForward).toBeUndefined()
  })

  it("without a timestamp, carries the most recent vital", () => {
    // A generic "add vitals" with no column picks the latest reading.
    const { carryForward } = pickVitalsForColumn([v0, v2], START, undefined, new Date(at(30)))
    expect(carryForward?.id).toBe("v2")
  })

  it("finds the row's reading when the case did not begin on a whole five minutes", () => {
    const begun = new Date(START.getTime() + 2 * 60_000)
    const reading = ev({ id: "late", type: "vital", ts: at(32), heartRate: 96 })
    expect(pickVitalsForColumn([reading], begun, at(30)).existing?.id).toBe("late")
    expect(pickVitalsForColumn([reading], begun, at(35))).toMatchObject({ existing: undefined, carryForward: { id: "late" } })
    expect(pickVitalsForColumn([reading], begun, undefined, new Date(at(34))).existing?.id).toBe("late")
  })

  // Found 2026-11-21: opened from "now" or Monitoring in a cell that already had a reading,
  // a second reading was written into the same cell.
  it("without a timestamp, edits the reading already in now's cell", () => {
    const { existing } = pickVitalsForColumn([v0, v2], START, undefined, new Date(at(12)))
    expect(existing?.id).toBe("v2")
  })

  it("returns nothing when the case has no start anchor", () => {
    expect(pickVitalsForColumn([v0, v2], null, at(20))).toEqual({})
  })

  it("does not stretch an open case's columns past 48 hours from its start by the clock alone (10.9.0)", () => {
    const start = new Date("2026-11-26T12:00:00.000Z")
    const now = new Date("2026-11-29T12:00:00.000Z")
    const state = loadedTimetableStateFromLog([{ id: "s", ts: start.toISOString(), type: "clinical_event", label: "Anaesthesia start" } as never], now, start, null)
    expect(state.columnCount).toBe(48 * 12 + 12)
  })

  it("goes on to an entry charted later in such a case", () => {
    const start = new Date("2026-11-26T12:00:00.000Z")
    const now = new Date("2026-11-29T12:00:00.000Z")
    const later = new Date("2026-11-28T20:00:00.000Z")
    const state = loadedTimetableStateFromLog([
      { id: "s", ts: start.toISOString(), type: "clinical_event", label: "Anaesthesia start" } as never,
      { id: "d", ts: later.toISOString(), type: "drug", name: "Fentanyl", dose: "100", unit: "mcg" } as never,
    ], now, start, null)
    expect(state.columnCount).toBe(Math.ceil((later.getTime() - start.getTime()) / (5 * 60_000)) + 12)
  })
})
