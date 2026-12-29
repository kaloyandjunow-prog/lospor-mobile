import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { AuthProvider } from "@/lib/auth-context"
import { PreferencesProvider } from "@/lib/preferences-context"
import { render } from "@/test/render"
import { getLabByName, getLabOutOfRange } from "@/lib/labs"
import { colors } from "@/theme/colors"
import { ManualLabPanel } from "./ManualLabPanel"

vi.mock("@expo/vector-icons/Ionicons", () => ({ default: () => null }))
vi.mock("@/lib/haptic", () => ({ hapticTick: vi.fn() }))

type Row = Parameters<typeof ManualLabPanel>[0]["value"][number]

function mount(value: Row[]) {
  const onChange = vi.fn()
  const tree = render(<AuthProvider><PreferencesProvider initialLanguage="en"><ManualLabPanel value={value} onChange={onChange} /></PreferencesProvider></AuthProvider>)
  const find = (testID: string) => tree.root.findAll(node => node.props.testID === testID)
  const press = (testID: string) => act(() => { find(testID).find(node => typeof node.props.onPress === "function")!.props.onPress() })
  return { tree, onChange, find, press }
}

describe("the unit of a typed lab value on the PWA (10.16.0)", () => {
  it("is a wheel of our units only, never a text box, and stores the value in ours", () => {
    const { find, press, onChange } = mount([{ test: "Haemoglobin (Hb)", value: "8.9", unit: "g/L", source: "manual" }])
    expect(find("manual-lab-0-unit-wheel")).toHaveLength(0)
    press("manual-lab-0-unit")
    const wheel = find("manual-lab-0-unit-wheel").find(node => typeof node.props.onChange === "function")!
    expect(wheel.props.values.map((i: number) => wheel.props.format(i))).toEqual(["g/L", "g/dL", "mmol/L"])
    act(() => wheel.props.onChange(1))
    press("manual-lab-0-unit-set")
    expect(onChange).toHaveBeenLastCalledWith([
      { test: "Haemoglobin (Hb)", value: "89", unit: "g/L", source: "manual", reportedValue: "8.9", reportedUnit: "g/dL" },
    ])
  })

  it("shows a fixed unit where the test has one", () => {
    const { find } = mount([{ test: "aPTT", value: "30", unit: "s" }])
    expect(find("manual-lab-0-unit")).toHaveLength(0)
  })
})

describe("the test a row is about", () => {
  it("is the one of that exact name: a pH of 7.40 is not judged by another test's range", () => {
    const { tree } = mount([{ test: "pH", value: "7.40", unit: "" }])
    const box = tree.root.findAll(node => String(node.type) === "TextInput" && node.props.value === "7.40")[0]
    expect(box.props.style.borderColor).toBe(colors.border)
    expect(getLabOutOfRange(getLabByName("pH")!, 7.4)).toBeFalsy()
  })
})
