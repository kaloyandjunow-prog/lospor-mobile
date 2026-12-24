import { useState } from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/components/VitalStepper", () => ({ VitalStepper: () => null }))
vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ shade: (hex: string) => hex, language: "en", tc: (key: string) => key }) }))
vi.mock("@/lib/clinical-display", () => ({
  displayClinicalCode: (_category: string, value: string, _language: string, fallback?: { label?: string }) => fallback?.label ?? value,
}))

import { render } from "@/test/render"
import type { DrugEntryDraft } from "@/lib/use-drug-entry"
import { DrugSheet } from "./DrugSheet"

const cat = { cat: "Test drugs", color: "#3b82f6", drugs: [{ name: "Testacaine", unit: "mg" }] }
const commonProps = {
  visible: true, onClose: () => {}, drugCats: [cat], favouriteNames: [], scenarios: [], drugCat: cat, setDrugCat: () => {},
  drugPick: null, setDrugPick: () => {}, drugDose: "", setDrugDose: () => {}, dosePresets: {}, canStartAsInfusion: false,
  onConfirm: () => {}, onStartAsInfusion: () => {},
}

describe("a ready-made entry from the row panel's search", () => {
  function Harness({ onDose }: { onDose: (dose: string) => void }) {
    const [draft, setDraft] = useState<DrugEntryDraft>({ pick: null, dose: "" })
    const [drugCat, setDrugCat] = useState<typeof cat | null>(null)
    onDose(draft.dose)
    return (
      <DrugSheet
        {...commonProps}
        drugCat={drugCat}
        setDrugCat={setDrugCat as never}
        drugPick={draft.pick}
        drugDose={draft.dose}
        setDrugDose={dose => setDraft(current => ({ ...current, dose }))}
        drugRoute={draft.route}
        setDrugRoute={route => setDraft(current => ({ ...current, route }))}
        applyDrugSelection={setDraft}
        routes={{ Testacaine: ["IV", "Local infiltration"] }}
        routeProfiles={{ Testacaine: {
          IV: { mode: "dose", min: 0, max: 500, step: 10, quickValues: [50], unit: "mg" },
          "Local infiltration": { mode: "dose", min: 0, max: 50, step: 1, quickValues: [5], unit: "mL" },
        } } as never}
      />
    )
  }

  it("opens on the medicine, moves to the entry's route and fills the box with the typed amount", async () => {
    const { quickPick } = await import("@/lib/intraop-quick-pick")
    quickPick.set({ kind: "drug", name: "Testacaine", amount: 7, unit: "mL", route: "Local infiltration" })
    let dose = ""
    render(<Harness onDose={value => { dose = value }} />)
    await act(async () => {})
    expect(dose).toBe("7")
  })

  it("leaves the box empty and says so when the unit shown is not the entry's", async () => {
    const { quickPick } = await import("@/lib/intraop-quick-pick")
    quickPick.set({ kind: "drug", name: "Testacaine", amount: 7, unit: "mcg", route: "IV" })
    let dose = "unset"
    const tree = render(<Harness onDose={value => { dose = value }} />)
    await act(async () => {})
    expect(dose).toBe("")
    expect(tree.root.findAllByProps({ testID: "dose-not-entered" })[0]!.props.children).toBe("7 mcg was not entered. This sheet uses mg.")
  })
})
