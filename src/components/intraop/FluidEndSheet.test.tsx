import React, { useState } from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ tc: (key: string) => key, t: (key: string) => key, language: "en" }) }))

import { render } from "@/test/render"
import { VitalStepper } from "@/components/VitalStepper"
import type { ActiveFluid } from "@/lib/intraop-log-event"
import { FluidEndSheet } from "./FluidEndSheet"

// 10.13.2: the amount given is set with +/- and the app's keypad, not typed on the system keyboard.
describe("FluidEndSheet", () => {
  it("stops a bag at the amount set on the stepper, never above the bag", () => {
    const onConfirm = vi.fn()
    const target = { id: "f1", name: "Ringer", volume: "500", bagVolumeMl: 500 } as unknown as ActiveFluid
    function Host() {
      const [amount, setAmount] = useState("")
      return <FluidEndSheet visible onClose={() => {}} target={target} customAmount={amount} setCustomAmount={setAmount}
        onConfirm={onConfirm} newRate="" setNewRate={() => {}} onChangeRate={() => {}} />
    }
    const tree = render(<Host />)
    expect(tree.root.findAll(node => node.type === "TextInput" || (node.type as { displayName?: string })?.displayName === "TextInput")).toHaveLength(0)
    const stepper = tree.root.findByProps({ testID: "fluid-actual-amount" }).findByType(VitalStepper)
    expect(stepper.props.max).toBe(500)
    act(() => stepper.props.onChange(250))
    act(() => { tree.root.findByProps({ testID: "fluid-stop-actual" }).props.onPress() })
    expect(onConfirm).toHaveBeenCalledWith(250)
  })
})
