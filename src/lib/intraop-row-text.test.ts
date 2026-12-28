import { describe, expect, it } from "vitest"
import { hasRowWords, rowTextLines, rowTextWidth, wideRowAfterScroll, wideRowFoldsOn, wideRowHeight } from "./intraop-row-text"
import { fullRowText } from "./intraop-event-label"
import { buildRowSummary, type RowSummary } from "./intraop-running"
import type { LogEvent } from "./intraop-log-event"

const summary = (full: Partial<NonNullable<RowSummary["full"]>>): RowSummary => ({
  criticalParts: [], normalParts: [], drugParts: [], hasCritical: false, hasUnsynced: false,
  full: { criticalParts: [], normalParts: [], entries: [], ...full },
})

describe("the row tapped wide (10.20.0)", () => {
  it("counts the lines a text takes, breaking between words", () => {
    expect(rowTextLines("Propofol 150 mg", 240)).toBe(1)
    expect(rowTextLines("Balanced crystalloid 500 mL and more words", 136)).toBe(3)
    expect(rowTextLines("a".repeat(45), 136)).toBe(3)
    expect(rowTextWidth(200, 100)).toBe(120)
  })

  it("is as tall as everything in it, and never shorter than a closed row", () => {
    expect(wideRowHeight(60, summary({ normalParts: ["120/80"] }), 240, false)).toBe(60)
    const ten = wideRowHeight(60, summary({ entries: Array.from({ length: 10 }, (_, i) => ({ text: `Drug ${i}`, color: "#3b82f6" })) }), 240, false)
    expect(ten).toBeGreaterThanOrEqual(10 * 24 + 24)
    expect(wideRowHeight(60, summary({ entries: Array.from({ length: 10 }, (_, i) => ({ text: `Drug ${i}`, color: "#3b82f6" })) }), 240, true)).toBeGreaterThan(ten)
  })

  it("opens wide only when it names something", () => {
    expect(hasRowWords(summary({}), false)).toBe(false)
    expect(hasRowWords(summary({}), true)).toBe(true)
    expect(hasRowWords(summary({ entries: [{ text: "Ringer", color: "#06b6d4" }] }), false)).toBe(true)
  })

  it("folds at half the scroll, down to a closed row, and waits while it is out of sight", () => {
    expect(wideRowAfterScroll({ height: 200, minimum: 60, moved: 40, onScreen: true })).toBe(180)
    expect(wideRowAfterScroll({ height: 70, minimum: 60, moved: 40, onScreen: true })).toBe(60)
    expect(wideRowAfterScroll({ height: 200, minimum: 60, moved: 40, onScreen: false })).toBe(200)
  })

  it("folds to the end when the scrolling stops, unless it was only nudged", () => {
    expect(wideRowFoldsOn(190, 200)).toBe(true)
    expect(wideRowFoldsOn(198, 200)).toBe(false)
  })

  it("names every entry, the bag and the infusion included, but no reading twice and no answer to a question", () => {
    const events = ["drug", "vital", "fluid_start", "infusion_start", "infusion_rate", "gas_start", "complication", "prompt_answer", "drug", "drug", "drug"]
      .map((type, index) => ({ id: String(index), ts: "2026-12-28T08:00:00.000Z", type, name: `${type}-${index}` }) as LogEvent)
    const built = buildRowSummary({ systolic: 120, diastolic: 80, ibpSystolic: 70, ibpDiastolic: 40, bis: 45, tofRatio: 90, cvp: 10 }, events, event => event.name!, "en", { cvpUnit: "cmH2O" })
    expect(built.full!.entries.map(entry => entry.text)).toEqual(events.filter(event => event.type !== "vital" && event.type !== "prompt_answer").map(event => event.name))
    expect(built.full!.criticalParts).toEqual(["IBP 70/40"])
    expect(built.full!.normalParts).toEqual(["120/80", "BIS 45", "TOF 90", "CVP 13.6 cmH₂O"])
    // The closed row says what it said before.
    expect(built.criticalParts).toEqual([])
    expect(built.normalParts).toEqual(["120/80"])
  })

  it("says a bag was hung, not given, and that a planned entry is planned", () => {
    const words = { started: "started", planned: "{text} planned for {time}" }
    const past = "2026-01-01T08:00:00.000Z"
    expect(fullRowText({ type: "fluid_start", ts: past }, "Ringer 500 mL", words)).toBe("Ringer 500 mL · started")
    expect(fullRowText({ type: "fluid_start", ts: past, bolus: true }, "Bolus Ringer 100 mL", words)).toBe("Bolus Ringer 100 mL")
    expect(fullRowText({ type: "drug", ts: past }, "Propofol 150 mg", words)).toBe("Propofol 150 mg")
    expect(fullRowText({ type: "infusion_start", ts: "2999-01-01T08:00:00.000Z" }, "Noradrenaline", words)).toMatch(/^Noradrenaline planned for \d\d:\d\d$/)
  })
})
