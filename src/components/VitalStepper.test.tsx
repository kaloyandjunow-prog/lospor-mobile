import TestRenderer, { act } from "react-test-renderer"
import { Modal, Pressable } from "react-native"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticKey: () => {}, hapticTick: () => {} }))
vi.mock("@/lib/preferences-context", () => ({
  usePreferences: () => ({
    t: (key: string) => ({ keypadLoweredToMax: "Lowered to the maximum, {value}.", keypadRaisedToMin: "Raised to the minimum, {value}." } as Record<string, string>)[key] ?? key,
  }),
}))

import { VitalStepper } from "./VitalStepper"

// A number typed beyond the limits is brought to the nearest one and the
// field says so (2026-10-18); strengths read 0.5, not 0.500.

function typed(text: string, props: Partial<React.ComponentProps<typeof VitalStepper>> = {}) {
  const onChange = vi.fn()
  let tree!: TestRenderer.ReactTestRenderer
  act(() => {
    tree = TestRenderer.create(<VitalStepper value={0.5} onChange={onChange} min={0.05} max={1} step={0.025} precision={3} unit="%" {...props} />,
      { createNodeMock: () => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, 120, 44) }) })
  })
  // The number itself opens the keypad.
  const field = tree.root.findAllByType(Pressable).find(node => node.findAllByProps({ children: "0.5" }).length > 0)!
  act(() => { field.props.onPress() })
  // The innermost button showing the key (the backdrop and panel wrap them all).
  const key = (k: string) => tree.root.findAllByType(Pressable).filter(node => node.findAllByProps({ children: k }).length > 0).at(-1)!
  // Clear what is there ("0.5"), then type.
  for (let i = 0; i < 3; i++) act(() => { key("back").props.onPress() })
  for (const k of text) act(() => { key(k).props.onPress() })
  act(() => { tree.root.findByType(Modal).props.onRequestClose() })
  return { tree, onChange }
}

const notice = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByProps({ testID: "stepper-limit-notice" }).map(node => node.props.children)[0]

describe("VitalStepper keypad limits", () => {
  it("lowers a number above the maximum to it, and says so", () => {
    const { tree, onChange } = typed("3")
    expect(onChange).toHaveBeenLastCalledWith(1)
    expect(notice(tree)).toBe("Lowered to the maximum, 1 %.")
  })

  it("raises a number below the minimum to it, and says so", () => {
    const { tree, onChange } = typed("0")
    expect(onChange).toHaveBeenLastCalledWith(0.05)
    expect(notice(tree)).toBe("Raised to the minimum, 0.05 %.")
  })

  it("says nothing for a number within the limits, and shows it without trailing zeros", () => {
    const { tree, onChange } = typed("0.15")
    expect(onChange).toHaveBeenLastCalledWith(0.15)
    expect(notice(tree)).toBeUndefined()
    expect(tree.root.findAllByProps({ children: "0.5" }).length).toBeGreaterThan(0)
  })
})

describe("a scale whose step changes along it (10.2.0, fresh gas)", () => {
  it("steps by 0.1 L/min up to 5 and by 0.5 above, on the 0-20 slider", async () => {
    const { snapFreshGasFlow, stepFreshGasFlow } = await import("@lospor/core/gas-ranges")
    const onChange = vi.fn()
    let tree!: TestRenderer.ReactTestRenderer
    act(() => {
      tree = TestRenderer.create(<VitalStepper value={4.9} onChange={onChange} min={0} max={20} manualMax={100} step={0.1} precision={1} snap={snapFreshGasFlow} stepBy={stepFreshGasFlow} />,
        { createNodeMock: () => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, 120, 44) }) })
    })
    const [minus, plus] = tree.root.findAll(node => typeof node.props?.onStep === "function")
    act(() => { plus!.props.onStep() })
    expect(onChange).toHaveBeenLastCalledWith(5)
    act(() => { minus!.props.onStep() })
    expect(onChange).toHaveBeenLastCalledWith(4.8)
  })
})

describe("a drug dose typed by hand (core dose-entry)", () => {
  const drug = { freeTyping: true, min: 1, max: 11, step: 1, precision: 0, unit: "mcg" }

  it("keeps the number exactly: above the slider, between its steps, below its minimum", () => {
    for (const text of ["100000", "12", "0.4"]) {
      const { tree, onChange } = typed(text, drug)
      expect(onChange).toHaveBeenLastCalledWith(Number(text))
      expect(notice(tree)).toBeUndefined()
    }
  })

  it("takes no digit past the most a box holds, and says why until the next key it takes", () => {
    let tree!: TestRenderer.ReactTestRenderer
    act(() => {
      tree = TestRenderer.create(<VitalStepper value={5} onChange={() => {}} {...drug} />,
        { createNodeMock: () => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 0, 120, 44) }) })
    })
    act(() => { tree.root.findAllByType(Pressable).find(node => node.findAllByProps({ children: "5" }).length > 0)!.props.onPress() })
    const press = (k: string) => act(() => { tree.root.findAllByType(Pressable).filter(node => node.findAllByProps({ children: k }).length > 0).at(-1)!.props.onPress() })
    const refused = () => tree.root.findAllByProps({ testID: "dose-refused" })[0]?.props.children
    for (const k of "100000") press(k)
    expect(refused()).toBeUndefined()
    press("0")
    expect(refused()).toBe("The most that can be entered is 100000 mcg. Check the dose and the unit.")
    press("back")
    expect(refused()).toBeUndefined()
  })

  it("shows a dose as it was typed and steps from it without jumping to the maximum", () => {
    const onChange = vi.fn()
    let tree!: TestRenderer.ReactTestRenderer
    act(() => { tree = TestRenderer.create(<VitalStepper value={100000.5} onChange={onChange} {...drug} />) })
    expect(tree.root.findAllByProps({ testID: "stepper-value" })[0]!.props.children).toBe("100000.5")
    const step = (id: string) => act(() => { tree.root.findAllByProps({ testID: id }).find(node => node.props.onStep)!.props.onStep() })
    step("stepper-minus")
    expect(onChange).toHaveBeenLastCalledWith(99999.5)
    step("stepper-plus")
    expect(onChange).toHaveBeenLastCalledWith(100000.5)
  })
})

describe("an empty vital sign", () => {
  it("starts from the usual value, not from the lowest", () => {
    const onChange = vi.fn()
    let tree!: TestRenderer.ReactTestRenderer
    act(() => { tree = TestRenderer.create(<VitalStepper value={null} onChange={onChange} min={20} max={250} startAt={75} />) })
    act(() => { tree.root.findAllByProps({ testID: "stepper-plus" }).find(node => typeof node.props.onStep === "function")!.props.onStep() })
    expect(onChange).toHaveBeenLastCalledWith(75)
  })
})
