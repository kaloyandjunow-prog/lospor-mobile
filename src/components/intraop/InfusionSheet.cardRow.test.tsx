import React from "react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))
vi.mock("expo-haptics", () => ({}))
vi.mock("@/lib/preferences-context", () => ({
  usePreferences: () => ({ shade: (hex: string) => hex,
    language: "en",
    t: (key: string) => key,
    tc: (key: string) => key,
  }),
}))
vi.mock("@/lib/clinical-display", () => ({
  displayClinicalCode: (
    _category: string,
    value: string,
    _language: string,
    fallback?: { label?: string },
  ) => fallback?.label ?? value,
}))

import { render } from "@/test/render"
import { InfusionSheet } from "./InfusionSheet"
import { DoseSelector } from "./DoseSelector"
import type { PediatricInfusionProfileRule } from "@lospor/core/clinical-rules"

/**
 * A ruleset can withdraw one route of an infusion rather than the whole drug.
 * The chart dropped those from the route list; this sheet offered them, and
 * picking one left an empty box with no stated reason, because nothing resolves
 * for a withdrawn route.
 */

function renderSheet(element: React.ReactElement) {
  return render(element)
}

const rule = (
  routeDispositions: Record<string, "AUTO" | "MANUAL" | "HIDDEN">,
  over: Partial<PediatricInfusionProfileRule> = {},
): PediatricInfusionProfileRule => ({
  ruleKey: "ped.inf.test",
  ruleVersion: "1",
  itemKey: "Testamine",
  labelEn: "Testamine",
  labelBg: null,
  category: null,
  disposition: "AUTO",
  routeDispositions,
  manualEntryOnly: false,
  routeManualEntryOnly: {},
  minimumAgeDays: 0,
  maximumAgeDaysExclusive: 18 * 366,
  minimumWeightKg: null,
  minimumWeightInclusive: true,
  maximumWeightKg: null,
  maximumWeightInclusive: false,
  routineSuggestion: false,
  advisory: null,
  profile: {
    kind: "infusion",
    mode: "rate",
    rounding: "nearest_step",
    quickValues: [1],
    routes: Object.keys(routeDispositions),
    defaultRoute: "IV",
    weightBasis: "TBW",
    unit: "mcg/kg/min",
    min: 0,
    max: 10,
    step: 0.1,
  },
  unit: null,
  routeUnits: {},
  manualUnit: null,
  sourceIds: [],
  origin: "PLATFORM",
  presetId: "preset",
  ...over,
})

const TESTAMINE = { name: "Testamine", unit: "mcg/kg/min", color: "#3b82f6" }

const common = {
  visible: true,
  onClose: () => {},
  infDrugs: [TESTAMINE],
  favouriteNames: [],
  scenarios: [],
  ratePresets: {},
  infRate: "",
  setInfRate: () => {},
  onConfirm: () => {},
  setInfDrug: () => {},
  pediatricMode: true,
  patientAge: { value: 5, unit: "YEARS" as const },
  patientWeightKg: 18,
}

describe("InfusionSheet drug put in from a card row", () => {
  // "Switch to TIVA" on the malignant hyperthermia card sets the drug and its rate, not the route or the rule the picker
  // sets. A child's Start needs the rule, so it stayed grey with everything filled in.
  it("resolves the route and the rule for a drug that came with only a rate, so Start is not left grey", () => {
    const setInfRoute = vi.fn()
    const setInfRule = vi.fn()
    const tree = renderSheet(
      <InfusionSheet
        {...common}
        infDrug={TESTAMINE}
        infRate="4"
        setInfRoute={setInfRoute}
        setInfRule={setInfRule}
        pediatricInfusionProfiles={[rule({ IV: "AUTO" })]}
      />,
    )
    expect(tree.root.findByType(DoseSelector).props.confirmDisabled).toBe(true)
    expect(setInfRoute).toHaveBeenCalledWith("IV")
    expect(setInfRule).toHaveBeenCalledWith(expect.objectContaining({ key: "ped.inf.test" }))
  })

  it("leaves a drug alone that was chosen in the picker, with its route and rule already set", () => {
    const setInfRoute = vi.fn()
    const setInfRule = vi.fn()
    renderSheet(
      <InfusionSheet
        {...common}
        infDrug={TESTAMINE}
        infRate="4"
        infRoute="IV"
        infRule={{ key: "ped.inf.test", version: "1", sourceIds: [] }}
        setInfRoute={setInfRoute}
        setInfRule={setInfRule}
        pediatricInfusionProfiles={[rule({ IV: "AUTO" })]}
      />,
    )
    expect(setInfRoute).not.toHaveBeenCalled()
    expect(setInfRule).not.toHaveBeenCalled()
  })
})
