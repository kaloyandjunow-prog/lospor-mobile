import React, { useState } from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn(), hapticKey: vi.fn() }))
vi.mock("expo-haptics", () => ({}))

import { quickPick, type QuickPick } from "@/lib/intraop-quick-pick"
import type { DrugEntryDraft } from "@/lib/use-drug-entry"
import { DoseSelector } from "./DoseSelector"
import { DrugSheet } from "./DrugSheet"
import { FluidSheet } from "./FluidSheet"
import { FLUIDS, renderWithPreferences } from "./fluid-sheet-test-fixtures"
import { InfusionSheet } from "./InfusionSheet"

const TEXT = "1000000000 was not entered."
const none = () => {}
const profile = { mode: "dose", min: 0, max: 300, step: 10, quickValues: [100, 150], unit: "mg" }
const cat = { cat: "Induction", color: "#3b82f6", drugs: [{ name: "Propofol", unit: "mg" }] }

function Drug() {
  const [draft, setDraft] = useState<DrugEntryDraft>({ pick: null, dose: "" })
  const [drugCat, setDrugCat] = useState<typeof cat | null>(null)
  return <DrugSheet visible onClose={none} drugCats={[cat]} favouriteNames={[]} scenarios={[]} drugCat={drugCat} setDrugCat={setDrugCat as never}
    drugPick={draft.pick} setDrugPick={pick => setDraft(current => ({ ...current, pick }))} drugDose={draft.dose} setDrugDose={dose => setDraft(current => ({ ...current, dose }))}
    drugRoute={draft.route} setDrugRoute={route => setDraft(current => ({ ...current, route }))} applyDrugSelection={setDraft}
    dosePresets={{}} canStartAsInfusion={false} onConfirm={none} onStartAsInfusion={none} patientWeightKg={75}
    routes={{ Propofol: ["IV"] }} routeProfiles={{ Propofol: { IV: profile } } as never} doseCalcs={{ Propofol: { perKg: 2, basis: "TBW", hint: "", roundTo: 10 } }} />
}

function Infusion() {
  const [drug, setDrug] = useState<{ name: string; unit: string; color: string } | null>(null)
  const [rate, setRate] = useState("")
  const [route, setRoute] = useState<string | undefined>()
  return <InfusionSheet visible onClose={none} infDrugs={[{ name: "Propofol", unit: "mg/kg/hr", color: "#3b82f6" }]} favouriteNames={[]} scenarios={[]} ratePresets={{}}
    infDrug={drug} setInfDrug={setDrug} infRate={rate} setInfRate={setRate} onConfirm={none} routes={{ Propofol: ["IV"] }} infRoute={route} setInfRoute={setRoute}
    ranges={{ Propofol: { min: 0, max: 12, step: 0.5 } }} suggestedRates={{ Propofol: "6" }} patientWeightKg={75} />
}

function Fluid() {
  const [fluid, setFluid] = useState<(typeof FLUIDS)[number] | null>(null)
  const [volume, setVolume] = useState("")
  const [rate, setRate] = useState("")
  return <FluidSheet visible onClose={none} fluidList={FLUIDS} flFluid={fluid} setFlFluid={setFluid as never} flVol={volume} setFlVol={setVolume}
    flEntryMode="VOLUME" setFlEntryMode={none} flRate={rate} setFlRate={setRate} onConfirm={none} quickVolumes={{ [FLUIDS[0].name]: [250, 500] }} />
}

async function open(kind: QuickPick["kind"], name: string, sheet: React.ReactElement, notEntered?: string, typed: Partial<QuickPick> = {}) {
  quickPick.set({ kind, name, ...(notEntered ? { notEntered } : {}), ...typed })
  const tree = renderWithPreferences(sheet)
  await act(async () => {})
  const selector = () => tree.root.findByType(DoseSelector).props
  const says = (text = TEXT) => JSON.stringify(tree.toJSON()).includes(text)
  return { selector, says }
}

describe("a sheet opened from an entry the search refused", () => {
  const sheets = [["drug", "Propofol", <Drug key="d" />], ["infusion", "Propofol", <Infusion key="i" />], ["fluid", FLUIDS[0].name, <Fluid key="f" />]] as const

  it.each(sheets)("%s: says so with an empty box, until a value is entered", async (kind, name, sheet) => {
    const { selector, says } = await open(kind, name, sheet, TEXT)
    expect(selector().value).toBe("")
    expect(says()).toBe(true)
    act(() => { selector().onValueChange("5") })
    expect(selector().value).toBe("5")
    expect(says()).toBe(false)
  })

  it.each([
    ["drug", <Drug key="d" />, "mcg", "mg"],
    ["infusion", <Infusion key="i" />, "mcg/kg/min", "mg/kg/hr"],
  ] as const)("%s: an amount in another unit than the sheet's is named, not replaced by the suggested one", async (kind, sheet, typed, own) => {
    const { selector, says } = await open(kind, "Propofol", sheet, undefined, { amount: 5, unit: typed, route: "IV" })
    expect(selector().value).toBe("")
    expect(says(`5 ${typed} was not entered. This sheet uses ${own}.`)).toBe(true)
    act(() => { selector().onValueChange("5") })
    expect(says("was not entered")).toBe(false)
  })

  it("fills the infusion box when the units differ only in writing, and in mL/hr when that was typed", async () => {
    const written = await open("infusion", "Propofol", <Infusion />, undefined, { amount: 5, unit: "mg/kg/h", route: "IV" })
    expect(written.selector().value).toBe("5")
    const pump = await open("infusion", "Propofol", <Infusion />, undefined, { amount: 8, unit: "mL/hr", entryUnit: "mL/hr", route: "IV" })
    expect(pump.selector().value).toBe("8")
    expect(pump.says("was not entered")).toBe(false)
  })

  it.each(sheets)("%s: an ordinary pick keeps its suggested value and says nothing", async (kind, name, sheet) => {
    const { selector, says } = await open(kind, name, sheet)
    expect(Number(selector().value)).toBeGreaterThan(0)
    expect(says()).toBe(false)
  })
})
