import type { PediatricInfusionProfileRule } from "@lospor/core/clinical-rules"
import { describe, expect, it } from "vitest"
import { resolvePediatricInfusionAvailability } from "./pediatric-infusion-routes"

/** A child's local anaesthetic pump opens where the case's catheter is (10.18.0). */
const bupivacaine: PediatricInfusionProfileRule = {
  ruleKey: "ped.inf.bupivacaine", ruleVersion: "1", itemKey: "Bupivacaine", labelEn: "Bupivacaine", labelBg: null, category: null,
  disposition: "AUTO", routeDispositions: { EPIDURAL: "AUTO", PERINEURAL: "MANUAL" }, manualEntryOnly: false, routeManualEntryOnly: {},
  minimumAgeDays: 0, maximumAgeDaysExclusive: 18 * 366, minimumWeightKg: null, minimumWeightInclusive: true, maximumWeightKg: null, maximumWeightInclusive: false,
  routineSuggestion: false, advisory: null,
  profile: { kind: "infusion", mode: "rate", rounding: "nearest_step", quickValues: [0.1], routes: ["EPIDURAL", "PERINEURAL"], defaultRoute: "EPIDURAL", weightBasis: "TBW", unit: "mg/kg/hr", min: 0, max: 0.2, step: 0.01 },
  unit: null, routeUnits: {}, manualUnit: null, sourceIds: [],
} as unknown as PediatricInfusionProfileRule

const opensOn = (techniques?: string[], rule = bupivacaine) =>
  resolvePediatricInfusionAvailability({ itemKey: "Bupivacaine", age: { value: 6, unit: "YEARS" }, weightKg: 20, profiles: [rule], techniques }).defaultRoute

describe("the route a child's local anaesthetic infusion opens on", () => {
  it("follows the block, and keeps the authored route when the case does not say", () => {
    expect(opensOn(["BLOCK_FEMORAL"])).toBe("PERINEURAL")
    expect(opensOn(["GENERAL_TIVA"])).toBe("EPIDURAL")
    expect(opensOn()).toBe("EPIDURAL")
  })

  it("never opens on a route the rules have withdrawn", () => {
    expect(opensOn(["BLOCK_FEMORAL"], { ...bupivacaine, routeDispositions: { EPIDURAL: "AUTO", PERINEURAL: "HIDDEN" } })).toBe("EPIDURAL")
  })
})
