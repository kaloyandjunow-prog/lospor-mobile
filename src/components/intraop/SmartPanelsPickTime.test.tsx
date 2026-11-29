import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({
  usePreferences: () => ({ tc: (key: string) => key, language: "en", airwayScreen: "smart" }),
}))
vi.mock("@/lib/haptic", () => ({ hapticTick: () => {}, hapticKey: () => {}, hapticConfirm: () => {} }))

import { render } from "@/test/render"
import { AirwaySmartPanel } from "./AirwaySmartPanel"
import { VascularSmartPanel } from "./VascularSmartPanel"

// 10.9.0: "Pick" on a device card is the time wheel, as every time in the PWA -- never a box to type in.
const START = "2026-11-02T09:30:00.000Z"
const NOW = "2026-11-02T09:55:00.000Z"
type Tree = ReturnType<typeof render>
const byId = (tree: Tree, id: string) => tree.root.findAll(node => node.props?.testID === id)[0]
// The element that is pressed: a composite carrying the same testID has no press of its own.
const press = (tree: Tree, id: string) => act(() => { tree.root.findAll(node => node.props?.testID === id && typeof node.props.onPress === "function")[0]!.props.onPress() })
const column = (tree: Tree, id: string) => tree.root.findAll(node => node.props?.testID === id && typeof node.type !== "string" && typeof node.props.onChange === "function")[0]!

function turnTo(tree: Tree, hour: number, minute: number) {
  act(() => { (column(tree, "time-wheel-hours").props.onChange as (value: number) => void)(hour) })
  act(() => { (column(tree, "time-wheel-minutes").props.onChange as (value: number) => void)(minute) })
}

describe("the airway card's own time", () => {
  function setup() {
    const onSave = vi.fn()
    const tree = render(
      <AirwaySmartPanel request={{ device: "LMA", source: "tab" }} entries={[]} patient={{ clinicalMode: "ADULT", ageYears: 45, weightKg: 82, heightCm: 182, sex: "MALE" } as never}
        startedAt={START} now={() => NOW} timeZone="UTC" difficultAirway={false} deviceLabel={code => code} toolLabel={code => code} onSave={onSave} onClose={() => {}} />,
    )
    return { tree, onSave }
  }

  it("has no typed box: Pick shows the wheel field, opening on the time it is given", () => {
    const { tree } = setup()
    press(tree, "airway-smart-time-pick")
    expect(tree.root.findAll(node => String(node.type) === "TextInput" && node.props?.testID === "airway-smart-time-input")).toHaveLength(0)
    expect(byId(tree, "airway-smart-time-input")).toBeDefined()
  })

  it("saves the device at the time turned to on the wheel, in the case's zone", () => {
    const { tree, onSave } = setup()
    press(tree, "airway-smart-time-pick")
    press(tree, "airway-smart-time-input")
    turnTo(tree, 9, 40)
    press(tree, "airway-smart-time-input-ok")
    press(tree, "airway-smart-add")
    expect(onSave).toHaveBeenCalledTimes(1)
    const [entries] = onSave.mock.calls[0] as [{ insertedAt: string }[]]
    expect(entries.at(-1)?.insertedAt).toBe("2026-11-02T09:40:00.000Z")
  })
})

describe("the vascular card's own time", () => {
  function setup() {
    const onSave = vi.fn()
    const tree = render(
      <VascularSmartPanel request={{ type: "PERIPHERAL", source: "tab" } as never} lines={[]} patient={{ clinicalMode: "ADULT", ageYears: 45, weightKg: 82, heightCm: 182, sex: "MALE" } as never}
        startedAt={START} now={() => NOW} timeZone="UTC" siteLabel={code => code} onSave={onSave} onClose={() => {}} />,
    )
    return { tree, onSave }
  }

  it("takes the time from the wheel field, not a typed box", () => {
    const { tree } = setup()
    press(tree, "vascular-smart-time-pick")
    expect(tree.root.findAll(node => String(node.type) === "TextInput" && node.props?.testID === "vascular-smart-time-input")).toHaveLength(0)
    press(tree, "vascular-smart-time-input")
    turnTo(tree, 9, 45)
    press(tree, "vascular-smart-time-input-ok")
    expect(byId(tree, "vascular-smart-add")!.props.disabled).toBeFalsy()
  })
})
