import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { CLINICAL_STRINGS } from "@/i18n/clinical-strings"
import { PlannedAnaesthesiaSection } from "./PlannedAnaesthesiaSection"

vi.mock("@/lib/use-option-library", () => ({ useOptionLibrary: () => ({ options: [] }) }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ language: "bg", tc: (key: string) => key }) }))

const tc = (key: string) => (CLINICAL_STRINGS.bg as Record<string, string>)[key] ?? key

describe("the planned anaesthesia on the PWA form", () => {
  it("keeps the rest of the plan when one part changes", () => {
    const onChange = vi.fn()
    const tree = render(<PlannedAnaesthesiaSection medications={[]} value={{ techniques: ["GENERAL_TIVA"], airwayDevices: ["LMA"] }} onChange={onChange} language="bg" tc={tc as never} />)
    // Ventilation after the operation is a pill like the rest of the plan (10.9.2), not a switch.
    const pill = () => tree.root.find(node => node.props.testID === "preop-planned-ventilation-postopVentilation" && typeof node.props.onPress === "function")
    expect(pill().props.accessibilityState).toEqual({ checked: false })
    act(() => { pill().props.onPress() })
    expect(onChange).toHaveBeenLastCalledWith({ techniques: ["GENERAL_TIVA"], airwayDevices: ["LMA"], airwayTools: [], vascularAccesses: [], postopVentilation: true })
    const shown = JSON.stringify(tree.toJSON())
    expect(shown).toContain("Планирана анестезия")
    expect(shown).toContain("Изкуствена белодробна вентилация след операцията")
    // No small print under the plan.
    expect(shown).not.toContain("Отпечатва се в обобщението")
    expect(tree.root.findAll(node => typeof node.props.onValueChange === "function" && node.props.testID === "preop-planned-ventilation")).toHaveLength(0)
  })

  it("a press on the chosen ventilation pill takes it off", () => {
    const onChange = vi.fn()
    const tree = render(<PlannedAnaesthesiaSection medications={[]} value={{ postopVentilation: true }} onChange={onChange} language="bg" tc={tc as never} />)
    const pill = tree.root.find(node => node.props.testID === "preop-planned-ventilation-postopVentilation" && typeof node.props.onPress === "function")
    expect(pill.props.accessibilityState).toEqual({ checked: true })
    act(() => { pill.props.onPress() })
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ postopVentilation: false }))
  })

  it("says a planned spinal and an anticoagulant beside each other (10.18.0)", () => {
    const shown = (medications: { label: string; atcCode: string }[], technique: string) =>
      JSON.stringify(render(<PlannedAnaesthesiaSection medications={medications} value={{ techniques: [technique] }} onChange={() => {}} language="bg" tc={tc as never} />).toJSON())
    const apixaban = [{ label: "Apixaban", atcCode: "B01AF02" }]
    expect(shown(apixaban, "SPINAL_SINGLE_LUMBAR")).toContain("Приема антикоагулант")
    expect(shown(apixaban, "GENERAL_TIVA")).not.toContain("Приема антикоагулант")
    expect(shown([], "SPINAL_SINGLE_LUMBAR")).not.toContain("Приема антикоагулант")
  })
})
