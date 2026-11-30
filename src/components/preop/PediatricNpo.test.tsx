import React from "react"
import { useForm } from "react-hook-form"
import { describe, expect, it, vi } from "vitest"
import { AuthProvider } from "@/lib/auth-context"
import { PreferencesProvider } from "@/lib/preferences-context"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { act } from "react-test-renderer"
import { pressByText, queryByText, render } from "@/test/render"
import { PediatricFastingFields } from "./PediatricPreopSections"

vi.mock("@expo/vector-icons/Ionicons", () => ({ default: () => null }))
vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))

let latest: PreopFormInput["pediatricFasting"] = []

function Harness() {
  const { control, setValue, watch } = useForm<PreopFormInput>({ defaultValues: { clinicalMode: "PEDIATRIC", ageValue: 4, ageUnit: "YEARS", pediatricFasting: [] } as never })
  latest = watch("pediatricFasting")
  // Its own section since 10.0.0, no longer inside the risk scores.
  return <PediatricFastingFields control={control} setValue={setValue} language="en" />
}

describe("the nil-by-mouth assignment on the PWA", () => {
  it("assigns hours before surgery from APAGBI 2023, with no last-intake question", () => {
    const tree = render(<AuthProvider><PreferencesProvider initialLanguage="en"><Harness /></PreferencesProvider></AuthProvider>)
    expect(queryByText(tree, "Hours since last intake")).toBeNull()
    pressByText(tree, "Assign APAGBI 2023 hours")
    expect(latest?.map(row => [row.category, row.hoursBefore])).toEqual([
      ["CLEAR_FLUIDS", 1], ["BREAST_MILK", 3], ["INFANT_FORMULA_UNDER_1_YEAR", 4], ["SOLID_FOOD_OR_COW_MILK", 6],
    ])
  })

  it("sets the hours of one intake on a wheel in a sheet, and clears them there (10.9.2)", () => {
    const tree = render(<AuthProvider><PreferencesProvider initialLanguage="en"><Harness /></PreferencesProvider></AuthProvider>)
    const press = (testID: string) => act(() => { tree.root.find(node => node.props.testID === testID && typeof node.props.onPress === "function").props.onPress() })
    // No number box: a button with the value opens the wheel.
    expect(tree.root.findAll(node => node.props.testID === "npo-CLEAR_FLUIDS-hours-wheel")).toHaveLength(0)
    press("npo-CLEAR_FLUIDS-hours")
    expect(tree.root.findAll(node => node.props.testID === "npo-CLEAR_FLUIDS-hours-wheel").length).toBeGreaterThan(0)
    press("npo-CLEAR_FLUIDS-hours-set")
    // The wheel opens on the policy minimum when nothing is set (1 h for clear fluids).
    expect(latest?.map(row => [row.category, row.hoursBefore])).toEqual([["CLEAR_FLUIDS", 1]])
    press("npo-CLEAR_FLUIDS-hours")
    press("npo-CLEAR_FLUIDS-hours-clear")
    expect(latest).toEqual([])
  })
})
