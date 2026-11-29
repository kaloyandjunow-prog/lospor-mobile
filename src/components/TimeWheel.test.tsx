import TestRenderer, { act } from "react-test-renderer"
import { ScrollView } from "react-native"
import { beforeEach, describe, expect, it, vi } from "vitest"

const tick = vi.fn()
vi.mock("@/lib/haptic", () => ({ hapticTick: () => tick(), hapticKey: () => {}, hapticConfirm: () => {} }))
vi.mock("@/theme/colors", () => ({ useShade: () => (hex: string) => hex }))

import { WheelColumn } from "./TimeWheel"

// 10.9.0: the value under the centre is the chosen one while the column moves, with a haptic tick for each; a value
// that is only scrolled to needs no tap afterwards.
const VALUES = [10, 11, 12, 13, 14]
const at = (rows: number) => ({ nativeEvent: { contentOffset: { y: rows * 44 }, velocity: { y: 1 } } })

beforeEach(() => { tick.mockClear() })

describe("the wheel column on a touch screen", () => {
  it("chooses each value it passes, ticking once for each", () => {
    const onChange = vi.fn()
    let tree!: TestRenderer.ReactTestRenderer
    act(() => { tree = TestRenderer.create(<WheelColumn values={VALUES} value={10} onChange={onChange} label="Hour" />) })
    const scroll = tree.root.findByType(ScrollView)
    act(() => { scroll.props.onScroll(at(5 * 2 + 1)) })
    act(() => { scroll.props.onScroll(at(5 * 2 + 3)) })
    expect(onChange.mock.calls.map(call => call[0])).toEqual([11, 13])
    expect(tick).toHaveBeenCalledTimes(2)
  })

  it("does not repeat the value it is already on", () => {
    const onChange = vi.fn()
    let tree!: TestRenderer.ReactTestRenderer
    act(() => { tree = TestRenderer.create(<WheelColumn values={VALUES} value={10} onChange={onChange} label="Hour" />) })
    const scroll = tree.root.findByType(ScrollView)
    act(() => { scroll.props.onScroll(at(5 * 2 + 2)) })
    act(() => { scroll.props.onScroll(at(5 * 2 + 2)) })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it("follows a scroll that comes without any touch event, as in the PWA's browser", () => {
    const onChange = vi.fn()
    let tree!: TestRenderer.ReactTestRenderer
    act(() => { tree = TestRenderer.create(<WheelColumn values={VALUES} value={10} onChange={onChange} label="Hour" />) })
    act(() => { tree.root.findByType(ScrollView).props.onScroll(at(5 * 2 + 3)) })
    expect(onChange).toHaveBeenCalledWith(13)
  })
})

describe("digits typed on a keyboard turn the wheels (10.9.0)", () => {
  it("adds digits, takes one back with Backspace, and begins a new time after a pause", async () => {
    const { typedTimeStep } = await import("./TimeWheel")
    let state = { digits: "", at: 0 }
    for (const key of "2243") state = typedTimeStep(state, key, 10_000)!
    expect(state.digits).toBe("2243")
    state = typedTimeStep(state, "Backspace", 10_100)!
    expect(state.digits).toBe("224")
    expect(typedTimeStep(state, "a", 10_200)).toBeNull()
    expect(typedTimeStep(state, "0", 20_000)!.digits).toBe("0")
  })
})
