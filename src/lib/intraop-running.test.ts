import { describe, expect, it } from "vitest"
import { runningItemsAt as runningItemsWithStart, runningItemsByCol, vitalSummary, buildRowSummary } from "./intraop-running"

// 10.8.0: items carry their start column (for their running total), and the new layout their name and dose
// apart; these checks are about the rest.
const runningItemsAt = (...args: Parameters<typeof runningItemsWithStart>) =>
  runningItemsWithStart(...args).map(({ startCol: _startCol, name: _name, dose: _dose, ...rest }) => rest)
import type { TimetableData } from "@/components/IntraopTimetable"
import type { LogEvent } from "@/lib/intraop-log-event"

const tt = (over: Record<string, unknown>): TimetableData =>
  ({ vitals: [], drugs: [], infusions: [], fluids: [], agents: [], gasSettings: [], ...over } as unknown as TimetableData)

describe("runningItemsAt", () => {
  it("includes an infusion active at the column with the rate in force", () => {
    const t = tt({ infusions: [{ id: "i1", name: "Noradrenaline", rate: "5", color: "#f00", startCol: 0, endCol: 5, rateChanges: [{ col: 2, rate: "8" }] }] })
    expect(runningItemsAt(t, 1)).toEqual([{ id: "inf-i1", label: "Noradrenaline 5", color: "#f00" }])
    expect(runningItemsAt(t, 3)).toEqual([{ id: "inf-i1", label: "Noradrenaline 8", color: "#f00" }]) // after rate change
    const withUnit = tt({ infusions: [{ id: "i2", name: "Ropivacaine 0.2%", rate: "0.208", unit: "mL/kg/hr", color: "#a5f", startCol: 0, endCol: 5 }] })
    expect(runningItemsAt(withUnit, 1)[0]?.label).toBe("Ropivacaine 0.2% 0.208 mL/kg/hr")
    expect(runningItemsAt(t, 6)).toEqual([]) // past endCol
    expect(runningItemsWithStart(t, 3)[0]?.startCol).toBe(0) // 10.8.0: for its running total
  })

  it("includes fluids and agents within their spans", () => {
    const t = tt({
      fluids: [{ id: "f1", name: "Ringer", volume: "1000", color: "#0bf", startCol: 0, endCol: 4 }],
      agents: [{ name: "Sevo", color: "#a5f", startCol: 1, endCol: 3 }],
    })
    expect(runningItemsAt(t, 2)).toEqual(expect.arrayContaining([
      { id: "fluid-f1", label: "Ringer 1000mL", color: "#0bf" },
      { id: "agent-Sevo", label: "Sevo", color: "#a5f" },
    ]))
  })

  it("marks a fluid given as a bolus, so it is not listed as running", () => {
    const t = tt({ fluids: [
      { id: "bag", name: "Ringer", volume: "500", color: "#0bf", startCol: 0, endCol: 5 },
      { id: "bol", name: "Ringer", volume: "160", color: "#0bf", startCol: 2, endCol: 2, bolus: true },
    ] })
    const items = runningItemsByCol(t, [1, 2, 3])
    expect(items.get(2)?.map(item => [item.id, !!item.bolus])).toEqual([["fluid-bag", false], ["fluid-bol", true]])
    expect(items.get(3)?.some(item => item.bolus)).toBeFalsy()
  })

  it("shows the current mL/h for a rate fluid", () => {
    const t = tt({
      fluids:[{
        id:"f-rate",
        name:"Ringer",
        category:"Crystalloids",
        volume:"35",
        color:"#0bf",
        startCol:0,
        endCol:4,
        fluidEntryMode:"RATE",
        rate:"40",
        unit:"mL/h",
        rateChanges:[{ col:2, ts:"2026-08-02T08:10:00.000Z", rate:"60", unit:"mL/h" }],
      }],
    })

    expect(runningItemsAt(t, 1)).toContainEqual({ id:"fluid-f-rate", label:"Ringer 40 mL/h", color:"#0bf" })
    expect(runningItemsAt(t, 3)).toContainEqual({ id:"fluid-f-rate", label:"Ringer 60 mL/h", color:"#0bf" })
  })

  it("keeps the name and the dose apart for the new layout", () => {
    const t = tt({
      infusions: [{ id: "i1", name: "Noradrenaline", rate: "5", unit: "mcg/min", color: "#f00", startCol: 0, endCol: 5 }],
      agents: [{ name: "Sevo", color: "#a5f", startCol: 0, endCol: 3, percent: 2 }],
    })
    const items = runningItemsWithStart(t, 1)
    expect(items.find(item => item.id === "inf-i1")).toMatchObject({ name: "Noradrenaline", dose: "5 mcg/min" })
    expect(items.find(item => item.id === "agent-Sevo")).toMatchObject({ name: "Sevo" })
  })

  it("keeps the name and the dose apart for the new layout", () => {
    const t = tt({
      infusions: [{ id: "i1", name: "Noradrenaline", rate: "5", unit: "mcg/min", color: "#f00", startCol: 0, endCol: 5 }],
      agents: [{ name: "Sevo", color: "#a5f", startCol: 0, endCol: 3, percent: 2 }],
    })
    const items = runningItemsWithStart(t, 1)
    expect(items.find(item => item.id === "inf-i1")).toMatchObject({ name: "Noradrenaline", dose: "5 mcg/min" })
    expect(items.find(item => item.id === "agent-Sevo")).toMatchObject({ name: "Sevo" })
  })

  it("builds the same running items by column in one pass", () => {
    const t = tt({
      infusions: [{ id: "i1", name: "Noradrenaline", rate: "5", color: "#f00", startCol: 0, endCol: 5, rateChanges: [{ col: 2, rate: "8" }] }],
      fluids: [{ id: "f1", name: "Ringer", volume: "1000", color: "#0bf", startCol: 1, endCol: 3 }],
      agents: [{ name: "Sevo", color: "#a5f", startCol: 2, endCol: 4 }],
    })
    const byCol = runningItemsByCol(t, [1, 2, 4, 6])
    expect(byCol.get(1)).toEqual(runningItemsWithStart(t, 1))
    expect(byCol.get(2)).toEqual(runningItemsWithStart(t, 2))
    expect(byCol.get(4)).toEqual(runningItemsWithStart(t, 4))
    expect(byCol.get(6)).toEqual(runningItemsWithStart(t, 6))
  })
})

describe("vitalSummary", () => {
  it("summarises present vitals and is empty when none", () => {
    expect(vitalSummary(undefined)).toBe("")
    expect(vitalSummary({ systolic: 120, diastolic: 80, heartRate: 72, spO2: 98 })).toBe("120/80  HR 72  SpO2 98")
  })
})

describe("buildRowSummary", () => {
  const label = (ev: LogEvent) => `${ev.name ?? ev.label}`

  it("routes out-of-range vitals to critical, in-range to normal", () => {
    const s = buildRowSummary({ systolic: 85, heartRate: 140, spO2: 92, temp: 34 }, [], label)
    expect(s.criticalParts).toEqual(["BP 85/?", "HR 140", "SpO2 92", "T 34"])
    expect(s.hasCritical).toBe(true)
    const ok = buildRowSummary({ systolic: 120, diastolic: 80, heartRate: 70, spO2: 98, etco2: 35 }, [], label)
    expect(ok.criticalParts).toEqual([])
    expect(ok.normalParts).toEqual(["120/80", "HR 70", "SpO2 98", "CO2 35"])
    expect(ok.hasCritical).toBe(false)
  })

  it("names a complication and a shock in the five minutes, not only drugs and events, and at most six", () => {
    const evs = [
      { id: "1", type: "drug", name: "Propofol" },
      { id: "2", type: "complication", label: "Hypotension" },
      { id: "3", type: "defibrillation", label: "Defibrillation" },
      { id: "4", type: "infusion_start", name: "Noradrenaline" },
      { id: "5", type: "clinical_event", label: "Incision" },
      { id: "6", type: "drug", name: "Fentanyl" },
      { id: "7", type: "drug", name: "Rocuronium" },
      { id: "8", type: "drug", name: "Ondansetron" },
    ] as unknown as LogEvent[]
    const s = buildRowSummary(undefined, evs, label)
    expect(s.drugParts).toEqual(["Propofol", "Hypotension", "Defibrillation", "Incision", "Fentanyl", "Rocuronium"])
  })

  it("names a fluid given as a bolus, but not a bag hung", () => {
    const evs = [
      { id: "1", type: "fluid_start", name: "Plasma-Lyte" },
      { id: "2", type: "fluid_start", name: "Ringer", bolus: true },
    ] as unknown as LogEvent[]
    expect(buildRowSummary(undefined, evs, label).drugParts).toEqual(["Ringer"])
  })

  it("takes the drug, event, complication and shock labels and flags unsynced", () => {
    const evs = [
      { id: "1", type: "drug", name: "Propofol" },
      { id: "2", type: "clinical_event", label: "Incision" },
      { id: "3", type: "vital" },
      { id: "4", type: "drug", name: "Fentanyl", syncStatus: "failed" },
    ] as unknown as LogEvent[]
    const s = buildRowSummary(undefined, evs, label)
    expect(s.drugParts).toEqual(["Propofol", "Incision", "Fentanyl"])
    expect(s.hasUnsynced).toBe(true)
  })
})

describe("a TCI infusion's running label (2026-10-18)", () => {
  it("shows the site, the target and the predicted value at the row", () => {
    const t0 = Date.UTC(2026, 9, 18, 8, 0)
    const t = tt({ infusions: [{
      id: "p", name: "Propofol", rate: "4", unit: "mcg/mL", color: "#3b82f6", startCol: 0, endCol: 6,
      startTs: new Date(t0).toISOString(), endTs: new Date(t0 + 35 * 60_000).toISOString(),
      tciModel: "SCHNIDER", tciSite: "EFFECT",
    }] })
    const label = runningItemsByCol(t, [4], { tciPatient: { ageYears: 40, weightKg: 70, heightCm: 175, sex: "MALE" } }).get(4)![0]!.label
    expect(label).toMatch(/^Propofol Ce 4 mcg\/mL ≈(3\.9|4)$/)
    expect(runningItemsByCol(t, [4]).get(4)![0]!.label).toBe("Propofol Ce 4 mcg/mL")
  })
})

describe("jet ventilation as a running bar (10.2.0)", () => {
  it("draws in every row from its start to its stop with the settings in force in that row", () => {
    const t = tt({ jetSettings: [{ id: "jet-1", startCol: 2, endCol: 5, stopped: true, pressureBar: 2, rate: 150, fio2: 100, settingsChanges: [{ col: 4, pressureBar: 2.5, rate: 300, fio2: 60 }] }] })
    expect(runningItemsAt(t, 1)).toEqual([])
    expect(runningItemsAt(t, 3)).toEqual([{ id: "jet-1", label: "Jet 2 bar · 150/min · FiO2 100%", color: "#14b8a6" }])
    expect(runningItemsAt(t, 5)).toEqual([{ id: "jet-1", label: "Jet 2.5 bar · 300/min · FiO2 60%", color: "#14b8a6", stopped: true }])
    expect(runningItemsAt(t, 6)).toEqual([])
  })
})

// 10.8.0: each running item says what it has come to, in Core's words (the web lane's total).
describe("running totals in the open row", () => {
  const at = (m: number) => new Date(Date.UTC(2026, 10, 22, 10, m)).toISOString()
  const t = { agents: [], vitals: {}, drugs: [], infusions: [],
    fluids: [{ id: "f1", name: "Ringer", category: "Crystalloids", volume: "", color: "#0bf", startCol: 0, endCol: 17, fluidEntryMode: "RATE", rate: 500, unit: "mL/h", startTs: at(0) }] } as unknown as TimetableData

  it("a rate fluid: volume, how long and the rate; nothing without the weights context", () => {
    const withTotals = runningItemsByCol(t, [6], { totals: { ibw: 70, tbw: 80, now: at(90), language: "en" } }).get(6)!
    // To the end of the opened row (10:35), not to now: an earlier row says what had run by then.
    expect(withTotals[0]!.total).toBe("292 mL · 35 min · 500 mL/h")
    expect(runningItemsByCol(t, [6]).get(6)![0]!.total).toBeUndefined()
  })
})
describe("two infusions of one group in a row", () => {
  const t = tt({ infusions: [
    { id: "a", name: "Propofol", rate: "6", unit: "mg/kg/hr", color: "#808080", startCol: 0, endCol: 8 },
    { id: "b", name: "Propofol", rate: "3", unit: "mg/kg/hr", color: "#808080", startCol: 2, endCol: 8 },
    { id: "c", name: "Fentanyl", rate: "1", unit: "mcg/kg/hr", color: "#808080", startCol: 2, endCol: 8 },
  ] })
  const sameGroup = { groupOf: (name: string) => (name === "Fentanyl" ? "Opioids" : "Hypnotics"), shade: (hex: string, index: number) => `${hex}-${index}` }
  it("tells the second by a shade of the colour and leaves the others as they are", () => {
    const items = runningItemsByCol(t, [4], { sameGroup }).get(4)!
    expect(items.map(item => item.color)).toEqual(["#808080", "#808080-1", "#808080"])
  })
  it("changes nothing without the rule", () => {
    expect(runningItemsByCol(t, [4]).get(4)!.map(item => item.color)).toEqual(["#808080", "#808080", "#808080"])
  })
})
