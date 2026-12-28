import { describe, expect, it } from "vitest"
import { cuffMap, vitalsGridDueRange, vitalsGridSigns, vitalsGridText, vitalsGridTone } from "./vitals-grid"

const none = { showEtco2: false, showTemperature: false, showBis: false, showTofRatio: false, showCvp: false, showIbp: false }
const units = { etco2: (v: number) => v, temp: (v: number) => v, cvp: (v: number) => v }

describe("vitals grid rows", () => {
  it("always has the cuff, the pulse and saturation, and a monitor only when it is on", () => {
    expect(vitalsGridSigns(none, [])).toEqual(["systolic", "diastolic", "map", "heartRate", "spO2"])
    expect(vitalsGridSigns({ ...none, showEtco2: true, showTemperature: true, showIbp: true }, []))
      .toEqual(["systolic", "diastolic", "map", "heartRate", "spO2", "etco2", "temp", "ibpSystolic", "ibpDiastolic", "ibpMap"])
  })
  it("never hides a number that was charted", () => {
    expect(vitalsGridSigns(none, [undefined, { cvp: 8, tofRatio: 0.9 }])).toContain("cvp")
    expect(vitalsGridSigns(none, [{ ibpMap: 70 }])).toContain("ibpSystolic")
  })
})

describe("vitals grid cells", () => {
  it("works the cuff mean out when the monitor gave none", () => {
    expect(cuffMap({ systolic: 120, diastolic: 60 })).toBe(80)
    expect(cuffMap({ systolic: 120, diastolic: 60, nibpMap: 85 })).toBe(85)
    expect(cuffMap({ systolic: 120 })).toBeUndefined()
  })
  it("colours by the row's own marks and the mean under 65", () => {
    expect(vitalsGridTone("systolic", 89)).toBe("critical")
    expect(vitalsGridTone("systolic", 90)).toBe("ok")
    expect(vitalsGridTone("map", 64)).toBe("critical")
    expect(vitalsGridTone("heartRate", 45)).toBe("low")
    expect(vitalsGridTone("heartRate", 140)).toBe("high")
    expect(vitalsGridTone("spO2", 94)).toBe("critical")
    expect(vitalsGridTone("etco2", 62)).toBe("high")
    expect(vitalsGridTone("bis", 20)).toBe("info")
  })
  it("does not mark a healthy infant by the adult limits", () => {
    const infant = 8 * 30
    expect(vitalsGridTone("systolic", 88, infant)).toBe("ok")
    expect(vitalsGridTone("systolic", 69, infant)).toBe("critical")
    expect(vitalsGridTone("map", 56, infant)).toBe("ok")
    expect(vitalsGridTone("ibpMap", 56, infant)).toBe("ok")
    expect(vitalsGridTone("heartRate", 145, infant)).toBe("ok")
    expect(vitalsGridTone("map", 64, 40 * 365)).toBe("critical")
  })
  it("writes temperature with one decimal and TOF as a ratio", () => {
    expect(vitalsGridText("temp", 36, units)).toBe("36.0")
    expect(vitalsGridText("tofRatio", 0.9, units)).toBe("0.9")
    expect(vitalsGridText("etco2", 4.8, units)).toBe("4.8")
    expect(vitalsGridText("systolic", 118, units)).toBe("118")
  })
})

describe("missed readings", () => {
  const vitals = new Map([[3, { systolic: 120 }], [5, { heartRate: 70 }]])
  const at = (col: number) => vitals.get(col)
  const cols = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  it("are due from the first reading to the five minutes before now", () => {
    expect(vitalsGridDueRange(cols, at, 8)).toEqual({ from: 3, to: 7 })
  })
  it("after the case, up to its last reading; with none, nothing is due", () => {
    expect(vitalsGridDueRange(cols, at, -1)).toEqual({ from: 3, to: 5 })
    expect(vitalsGridDueRange(cols, () => undefined, 8)).toBeNull()
  })
})
