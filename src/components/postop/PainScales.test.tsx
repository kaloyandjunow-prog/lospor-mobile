import React from "react"
import { describe, expect, it, vi } from "vitest"
import { act } from "react-test-renderer"
import { FLACC_ITEMS } from "@lospor/core/postop-pain"
import { colors } from "@/theme/colors"
import { render } from "@/test/render"
import { flaccPointTone, ItemScale } from "./PainScales"

describe("FLACC answers by colour on the PWA (10.9.2)", () => {
  it("0 is green, 1 yellow, 2 red; anything else has no colour", () => {
    expect(flaccPointTone(0)).toBe(colors.success)
    expect(flaccPointTone(1)).toBe(colors.warning)
    expect(flaccPointTone(2)).toBe(colors.danger)
    expect(flaccPointTone(3)).toBeUndefined()
  })

  it("a chosen answer takes its colour, and pressing it again clears it", () => {
    const onChange = vi.fn()
    const first = FLACC_ITEMS[0].key
    const tree = render(<ItemScale items={FLACC_ITEMS} values={{ [first]: 2 }} onChange={onChange} language="en" testID="flacc-scale" pointTone={flaccPointTone} />)
    const chosen = tree.root.find(node => node.props.testID === `flacc-scale-${first}-2` && typeof node.props.onPress === "function")
    expect(chosen.props.style.borderColor).toBe(colors.danger)
    expect(chosen.props.accessibilityState).toEqual({ selected: true })
    act(() => { chosen.props.onPress() })
    expect(onChange).toHaveBeenCalledWith(first, null)
    const idle = tree.root.find(node => node.props.testID === `flacc-scale-${first}-0` && typeof node.props.onPress === "function")
    expect(idle.props.style.borderColor).toBe(colors.border)
  })

  it("a scale with no tone (NIPS, PAED) keeps its blue", () => {
    const first = FLACC_ITEMS[0].key
    const tree = render(<ItemScale items={FLACC_ITEMS} values={{ [first]: 1 }} onChange={() => {}} language="en" testID="s" />)
    expect(tree.root.find(node => node.props.testID === `s-${first}-1` && typeof node.props.onPress === "function").props.style.borderColor).toBe(colors.primary)
  })
})
