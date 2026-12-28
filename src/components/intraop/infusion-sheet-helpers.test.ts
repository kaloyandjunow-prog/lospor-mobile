import { describe, expect, it } from "vitest"
import { activeInfusionSurface } from "./infusion-sheet-helpers"

const base = {
  drug: { name: "Noradrenaline", unit: "mcg/kg/min", color: "#ef4444" },
  route: "IV",
  searchOnlySelection: null,
  prospectiveGuidanceEnabled: true,
  profileFor: () => undefined,
  availabilityFor: () => undefined,
  routes: { Noradrenaline: ["IV"] },
  ratePresets: { Noradrenaline: ["0.05", "0.1"] },
  laConcentrations: {},
  ranges: { Noradrenaline: { min: 0, max: 2, step: 0.01 } },
}

describe("infusion surface of a child without an approved profile", () => {
  it("offers none of the library's adult rates, and any rate may be typed", () => {
    const surface = activeInfusionSurface({ ...base, pediatricMode: true })
    expect(surface.activeQuickValues).toBeUndefined()
    expect(surface.activeRange).toEqual({ min: 0, max: 100_000, step: 0.1 })
  })

  it("leaves an adult's as they are", () => {
    const surface = activeInfusionSurface(base)
    expect(surface.activeQuickValues).toEqual([0.05, 0.1])
    expect(surface.activeRange).toEqual({ min: 0, max: 2, step: 0.01 })
  })
})
