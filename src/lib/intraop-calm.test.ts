import { describe, expect, it } from "vitest"
import type { LogEvent } from "@/lib/intraop-log-event"
import type { RunningItem } from "@/lib/intraop-running"
import {
  CALM_FOLD_HEIGHT,
  calmAddActions,
  calmFolds,
  calmLaneBars,
  calmLanes,
  calmLaneScroll,
  clampLaneOffset,
  CALM_LANE_COL_W,
  calmPhaseAt,
  calmRowHeights,
  calmRowOffsets,
} from "./intraop-calm"

const at = (minute: number) => new Date(Date.UTC(2026, 11, 10, 8, minute)).toISOString()
const ev = (minute: number, over: Partial<LogEvent>): LogEvent => ({ id: `e${minute}`, ts: at(minute), type: "clinical_event", ...over } as LogEvent)

describe("calmPhaseAt", () => {
  const log = [
    ev(5, { type: "vital" }),
    ev(10, { label: "Induction" }),
    ev(20, { label: "Incision" }),
    ev(80, { label: "Procedure ended" }),
  ]
  it("reads the phase from what was charted up to the moment", () => {
    expect(calmPhaseAt(log, Date.parse(at(6)))).toBe("pre")
    expect(calmPhaseAt(log, Date.parse(at(12)))).toBe("induction")
    expect(calmPhaseAt(log, Date.parse(at(40)))).toBe("maintenance")
    expect(calmPhaseAt(log, Date.parse(at(90)))).toBe("emergence")
  })
  it("takes a drug given as the start of induction, and never goes back", () => {
    expect(calmPhaseAt([ev(3, { type: "drug", name: "Propofol" })], Date.parse(at(4)))).toBe("induction")
    expect(calmPhaseAt([ev(3, { label: "Incision" }), ev(4, { label: "Induction" })], Date.parse(at(5)))).toBe("maintenance")
  })
})

describe("calmAddActions", () => {
  it("puts four buttons first and every other action behind More", () => {
    for (const phase of ["pre", "induction", "maintenance", "emergence"] as const) {
      const { main, more } = calmAddActions(phase, true)
      expect(main).toHaveLength(4)
      expect(new Set([...main, ...more])).toEqual(new Set(["vital", "drug", "infusion", "fluid", "agent", "gas", "jet", "lab", "event"]))
    }
    expect(calmAddActions("maintenance", true).main).toEqual(["vital", "drug", "fluid", "event"])
    expect(calmAddActions("induction", false).more).not.toContain("jet")
  })
})

const item = (id: string, over: Partial<RunningItem> = {}): RunningItem => ({ id, label: id, name: id, dose: "", color: "#fff", ...over })

describe("calmLanes and calmLaneBars", () => {
  const rows = [0, 1, 2, 3, 4]
  const byCol = new Map<number, RunningItem[]>([
    [0, [item("inf-a", { dose: "5" })]],
    [1, [item("inf-a", { dose: "5" }), item("agent-Sevo", { dose: "2%" })]],
    [2, [item("inf-a", { dose: "8" }), item("agent-Sevo", { dose: "2%" })]],
    [3, [item("agent-Sevo", { dose: "2%", projected: true })]],
  ])
  it("gives each item one lane, in order of first appearance", () => {
    expect(calmLanes(rows, byCol).map(lane => lane.id)).toEqual(["inf-a", "agent-Sevo"])
  })
  it("splits a bar where its dose changes or it turns into the hour ahead", () => {
    const bars = calmLaneBars(rows, byCol, calmLanes(rows, byCol))
    expect(bars[0].segments.map(s => [s.startCol, s.endCol, s.dose])).toEqual([[0, 1, "5"], [2, 2, "8"]])
    expect(bars[1].segments.map(s => [s.startCol, s.endCol, s.dashed])).toEqual([[1, 2, false], [3, 3, true]])
  })
})

describe("calmFolds", () => {
  const rows = Array.from({ length: 12 }, (_, i) => i)
  const empty = new Set([1, 2, 3, 5, 6, 8, 9, 10, 11])
  it("folds three or more empty rows before now, and nothing from now on", () => {
    expect([...calmFolds(rows, col => empty.has(col), 9)]).toEqual([[1, 3]])
  })
  it("folds anywhere in an ended case, and keeps an unfolded stretch open", () => {
    expect([...calmFolds(rows, col => empty.has(col), -1)]).toEqual([[1, 3], [8, 11]])
    expect([...calmFolds(rows, col => empty.has(col), -1, new Set([1]))]).toEqual([[8, 11]])
  })
  it("lays a fold out as one short line and keeps every index for scrolling", () => {
    const heights = calmRowHeights(rows.slice(0, 5), 60, new Map([[1, 3]]))
    expect(heights).toEqual([60, CALM_FOLD_HEIGHT, 0, 0, 60])
    expect(calmRowOffsets(heights)).toEqual([0, 60, 60 + CALM_FOLD_HEIGHT, 60 + CALM_FOLD_HEIGHT, 60 + CALM_FOLD_HEIGHT])
  })
})

describe("calmLaneScroll", () => {
  it("stretches a case that fits across the screen, and does not move it", () => {
    expect(calmLaneScroll(12, 600, 8)).toEqual({ colW: 50, min: 0, initial: 0 })
  })
  it("draws a longer case at a fixed width, with now two thirds along, never past either end", () => {
    const { colW, min, initial } = calmLaneScroll(100, 600, 60)
    expect(colW).toBe(CALM_LANE_COL_W)
    expect(min).toBe(600 - 100 * CALM_LANE_COL_W)
    expect(initial).toBe(400 - 60 * CALM_LANE_COL_W)
    expect(calmLaneScroll(100, 600, 2).initial).toBe(0)
    expect(calmLaneScroll(100, 600, 99).initial).toBe(min)
    expect(clampLaneOffset(50, min)).toBe(0)
    expect(clampLaneOffset(-99999, min)).toBe(min)
  })
})
