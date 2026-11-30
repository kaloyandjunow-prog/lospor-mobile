import React from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { render } from "@/test/render"
import { ToggleCard } from "./ToggleCard"

afterEach(() => { vi.useRealTimers() })

const card = (tree: ReturnType<typeof render>) => tree.root.find(node => node.props.testID === "t" && typeof node.props.onPress === "function")

describe("the toggle card on the PWA (10.9.2)", () => {
  it("is one switch: a press anywhere on the card flips it", () => {
    const onChange = vi.fn()
    const tree = render(<ToggleCard testID="t" label="Allow AI" checked={false} onChange={onChange} />)
    expect(card(tree).props.accessibilityRole).toBe("switch")
    expect(card(tree).props.accessibilityState).toEqual({ checked: false, disabled: false })
    act(() => { card(tree).props.onPress() })
    expect(onChange).toHaveBeenCalledWith(true)
    act(() => { tree.update(<ToggleCard testID="t" label="Allow AI" checked onChange={onChange} />) })
    expect(card(tree).props.accessibilityState).toEqual({ checked: true, disabled: false })
    act(() => { card(tree).props.onPress() })
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it("shows its hint for a few seconds after a press, not as text under the card", () => {
    vi.useFakeTimers()
    const tree = render(<ToggleCard testID="t" label="Allow AI" checked={false} onChange={() => {}} hint="Names stay out of the frame." />)
    const shown = () => tree.root.findAll(node => node.props.testID === "t-hint")
    expect(shown()).toHaveLength(0)
    act(() => { card(tree).props.onPress() })
    expect(shown().length).toBeGreaterThan(0)
    act(() => { vi.advanceTimersByTime(4100) })
    expect(shown()).toHaveLength(0)
  })

  it("a disabled card does not switch", () => {
    const tree = render(<ToggleCard testID="t" label="x" checked={false} onChange={() => {}} disabled />)
    expect(card(tree).props.disabled).toBe(true)
  })
})
