import * as SecureStore from "expo-secure-store"
import React, { useState } from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn(), hapticKey: vi.fn() }))
vi.mock("expo-haptics", () => ({}))

import { clinicalRuleKey, pediatricDrugProfilesFromRules, type EffectiveClinicalRule } from "@lospor/core/clinical-rules"
import { createLosporPediatricV6Draft } from "@lospor/core/platform-clinical-drafts"
import { AuthProvider } from "@/lib/auth-context"
import { chartedDoseRange } from "@/lib/charted-dose-range"
import { quickPick } from "@/lib/intraop-quick-pick"
import type { LogEvent } from "@/lib/intraop-log-event"
import { PreferencesProvider } from "@/lib/preferences-context"
import { PRE_AUTH_LANGUAGE_KEY } from "@/lib/preferences-storage"
import type { DrugEntryDraft } from "@/lib/use-drug-entry"
import { pressByText, render } from "@/test/render"
import { DoseSelector } from "./DoseSelector"
import { DrugSheet } from "./DrugSheet"
import { EditEventSheet } from "./EditEventSheet"

// The provider replaces its first language with the stored one, or the appliance's Bulgarian, as soon as that is read; on a
// busy machine that came before the English texts were checked. English is the stored one here.
vi.mocked(SecureStore.getItemAsync).mockImplementation(async key => key === PRE_AUTH_LANGUAGE_KEY ? "en" : null)

const wrap = (element: React.ReactElement) => render(
  <AuthProvider><PreferencesProvider initialLanguage="en">{element}</PreferencesProvider></AuthProvider>,
)
const notices = (tree: ReturnType<typeof render>) => Array.from(new Set(
  tree.root.findAllByProps({ testID: "dose-range-notice" }).map(node => node.props.children as string)))

const draft = createLosporPediatricV6Draft()
const pediatricDrugProfiles = pediatricDrugProfilesFromRules(draft.rules.map(rule => ({
  id: clinicalRuleKey(rule.payload), ruleKey: clinicalRuleKey(rule.payload), ruleVersion: "6", payload: rule.payload,
  origin: "PLATFORM", presetId: draft.id, sourceRefs: [...rule.sourceRefs],
})) as unknown as EffectiveClinicalRule[])
const infant = { pediatricMode: true, patientAge: { value: 35, unit: "DAYS" as const }, patientWeightKg: 3.8, patientHeightCm: 53, pediatricDrugProfiles }
const adultFentanyl = { mode: "dose", min: 0, max: 500, step: 5, quickValues: [50, 100], unit: "mcg" }
const cat = { cat: "Opioids", color: "#3b82f6", drugs: [{ name: "Fentanyl", unit: "mcg" }] }

const unitless = { cat: "Own", color: "#3b82f6", drugs: [{ name: "Hospital drug", unit: "" }] }

function Sheet({ patient, onConfirm = () => {} }: { patient: Record<string, unknown>; onConfirm?: (dose: string) => void }) {
  const [selection, setSelection] = useState<DrugEntryDraft>({ pick: null, dose: "" })
  const [drugCat, setDrugCat] = useState<typeof cat | null>(null)
  return (
    <DrugSheet
      visible onClose={() => {}} drugCats={[cat, unitless]} favouriteNames={[]} scenarios={[]} setDrugPick={pick => setSelection(current => ({ ...current, pick }))} dosePresets={{}}
      canStartAsInfusion={false} onStartAsInfusion={() => {}}
      drugCat={drugCat} setDrugCat={setDrugCat as never}
      drugPick={selection.pick} drugDose={selection.dose} setDrugDose={dose => setSelection(current => ({ ...current, dose }))}
      drugRoute={selection.route} setDrugRoute={route => setSelection(current => ({ ...current, route }))}
      drugRule={selection.rule} applyDrugSelection={setSelection}
      routes={{ Fentanyl: ["IV"] }} routeProfiles={{ Fentanyl: { IV: adultFentanyl } } as never}
      onConfirm={() => onConfirm(selection.dose)}
      {...patient}
    />
  )
}

async function quickEntry(patient: Record<string, unknown>, amount: number) {
  quickPick.set({ kind: "drug", name: "Fentanyl", amount, unit: "mcg", route: "IV" })
  const onConfirm = vi.fn()
  const tree = wrap(<Sheet patient={patient} onConfirm={onConfirm} />)
  await act(async () => {})
  return { tree, onConfirm }
}

describe("a dose outside the patient's range", () => {
  it("warns after quick entry in an infant, and can still be added", async () => {
    const { tree, onConfirm } = await quickEntry(infant, 100000)
    expect(notices(tree)).toHaveLength(1)
    expect(notices(tree)[0]).toMatch(/^100000 mcg is above the usual range \(1–\d+ mcg\)\. Check the dose and the unit\.$/)
    const add = tree.root.findAllByProps({ testID: "drug-sheet-confirm" }).find(node => node.props.onPress)!
    expect(add.props.disabled).toBeFalsy()
    act(() => { add.props.onPress() })
    expect(onConfirm).toHaveBeenCalledWith("100000")
  })

  it("warns in an adult too, and says nothing inside the range or with guidance off", async () => {
    expect(notices((await quickEntry({}, 100000)).tree)).toEqual(["100000 mcg is above the usual range (0–500 mcg). Check the dose and the unit."])
    expect(notices((await quickEntry({}, 100)).tree)).toEqual([])
    expect(notices((await quickEntry({ prospectiveGuidanceEnabled: false }, 100000)).tree)).toEqual([])
  })

  it("warns when a charted dose is corrected, on the patient's own range", () => {
    const event = { id: "e1", type: "drug", ts: "2026-12-24T10:00:00.000Z", name: "Fentanyl", dose: "4", unit: "mcg", drugRoute: "IV" } as LogEvent
    const adult = { prospectiveGuidanceEnabled: true, pediatricMode: false, routeProfiles: { Fentanyl: { IV: adultFentanyl } } as never }
    expect(chartedDoseRange(event, adult)).toEqual({ min: 0, max: 500, unit: "mcg" })
    const range = chartedDoseRange(event, { prospectiveGuidanceEnabled: true, ...infant })
    expect(range).toMatchObject({ min: 1, unit: "mcg" })
    expect(range!.max).toBeLessThanOrEqual(11)
    expect(chartedDoseRange(event, { ...adult, prospectiveGuidanceEnabled: false })).toBeNull()
    const tree = wrap(<EditEventSheet visible event={event} dose="400" time="12:00" doseRange={range} onClose={() => {}} onDoseChange={() => {}} onTimeChange={() => {}} onConfirm={() => {}} />)
    expect(notices(tree)[0]).toContain("400 mcg is above the usual range")
  })
})

describe("a spinal volume above the usual one", () => {
  it("is warned about inside the range, on the sheet and when corrected", () => {
    const event = { id: "e1", type: "drug", ts: "2026-12-30T10:00:00.000Z", name: "Bupivacaine", dose: "3", unit: "mL", drugRoute: "INTRATHECAL" } as LogEvent
    const spinal = { mode: "concentration", min: 0, max: 10, step: 0.1, quickValues: [1.5, 2], unit: "mL", cautionAbove: 4 }
    const range = chartedDoseRange(event, { prospectiveGuidanceEnabled: true, pediatricMode: false, routeProfiles: { Bupivacaine: { INTRATHECAL: spinal } } as never })
    const shown = (dose: string) => notices(wrap(<EditEventSheet visible event={event} dose={dose} time="12:00" doseRange={range} onClose={() => {}} onDoseChange={() => {}} onTimeChange={() => {}} onConfirm={() => {}} />))
    expect(shown("4")).toEqual([])
    expect(shown("5")).toEqual(["5 mL is more than usual for this route (up to 4 mL). Check the dose."])
    expect(shown("11")[0]).toContain("above the usual range (0–10 mL)")
  })
})

describe("a drug with no unit", () => {
  it("asks for the unit, keeps Add off until it is chosen, and then records it", async () => {
    quickPick.set({ kind: "drug", name: "Hospital drug", amount: 5, unit: "", route: "IV" })
    const onConfirm = vi.fn()
    const tree = wrap(<Sheet patient={{}} onConfirm={onConfirm} />)
    await act(async () => {})
    const add = () => tree.root.findAllByProps({ testID: "drug-sheet-confirm" }).find(node => node.props.onPress)!
    act(() => { tree.root.findByType(DoseSelector).props.onValueChange("5") })
    expect(tree.root.findAllByProps({ testID: "dose-confirm-blocked" })[0]!.props.children).toBe("Choose the unit.")
    expect(add().props.disabled).toBe(true)
    pressByText(tree, "mcg")
    expect(add().props.disabled).toBeFalsy()
    // The choice stays open to correction.
    expect(tree.root.findByType(DoseSelector).props).toMatchObject({ unit: "mcg", unitSuffix: "mcg" })
    expect(tree.root.findByType(DoseSelector).props.units).toContain("mg")
  })
})
