import React from "react"
import TestRenderer, { act } from "react-test-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/haptic", () => ({ hapticConfirm: () => {}, hapticKey: () => {}, hapticTick: () => {} }))
vi.mock("@/lib/preferences-context", () => ({ usePreferences: () => ({ t: (key: string) => key, tc: (key: string) => key }) }))

import { rememberNumberEntryMode } from "@/lib/number-entry-mode"
import { ClinicalNumberInput } from "./ClinicalNumberInput"

type Tree = TestRenderer.ReactTestRenderer
const ROW = 42

function field(props: Partial<React.ComponentProps<typeof ClinicalNumberInput>> = {}) {
  const onChange = vi.fn()
  let tree!: Tree
  // The test renderer has no layout: the field's measurement, which opens the wheel, is given to it.
  const createNodeMock = () => ({ measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(0, 0, 200, 48), scrollTo: () => {} })
  act(() => { tree = TestRenderer.create(<ClinicalNumberInput onChange={onChange} min={0} max={120} startAt={40} showSteppers={false} {...props} />, { createNodeMock }) })
  return { tree, onChange }
}
const pressables = (tree: Tree) => tree.root.findAll(node => typeof node.props.onPress === "function" && typeof node.type !== "string")
const texts = (node: Tree["root"]) => node.findAll(child => typeof child.type === "string").flatMap(child => [child.props.children].flat()).filter(child => typeof child === "string" || typeof child === "number").join("")
const tap = (tree: Tree, label: string) => act(() => { pressables(tree).filter(node => texts(node) === label).at(-1)!.props.onPress({ stopPropagation() {} }) })
const isOpen = (tree: Tree) => tree.root.findAll(node => typeof node.props.onRequestClose === "function")[0]?.props.visible === true
const open = (tree: Tree) => { act(() => { pressables(tree)[0]!.props.onPress() }); act(() => { vi.advanceTimersByTime(500) }); expect(isOpen(tree)).toBe(true) }
const close = (tree: Tree) => act(() => { tree.root.findAll(node => typeof node.props.onRequestClose === "function")[0]!.props.onRequestClose() })
const wheel = (tree: Tree) => tree.root.findAll(node => typeof node.props.onScroll === "function" && node.props.snapToInterval === ROW)[0]!
const scrollTo = (tree: Tree, index: number) => act(() => { wheel(tree).props.onScroll({ nativeEvent: { contentOffset: { y: index * ROW } } }) })

describe("the number wheel", () => {
  beforeEach(() => { vi.useFakeTimers(); rememberNumberEntryMode("wheel") })
  afterEach(() => { vi.useRealTimers() })

  it("records nothing when an empty field is opened and closed, though it stands on the usual value", () => {
    const { tree, onChange } = field()
    open(tree)
    close(tree)
    expect(onChange).not.toHaveBeenCalled()
  })

  it("does not take its own way to the starting row for a choice", () => {
    const { tree, onChange } = field()
    act(() => { pressables(tree)[0]!.props.onPress() })
    scrollTo(tree, 0)
    scrollTo(tree, 40)
    act(() => { vi.advanceTimersByTime(500) })
    close(tree)
    expect(onChange).not.toHaveBeenCalled()
  })

  it("records the row turned to, and the starting row when it is tapped", () => {
    const turned = field()
    open(turned.tree)
    scrollTo(turned.tree, 47)
    close(turned.tree)
    expect(turned.onChange).toHaveBeenCalledWith(47)
    const tapped = field()
    open(tapped.tree)
    tap(tapped.tree, "40")
    expect(tapped.onChange).toHaveBeenCalledTimes(1)
    expect(tapped.onChange).toHaveBeenCalledWith(40)
  })

  it("leaves a stored value as it is when closed untouched", () => {
    const { tree, onChange } = field({ value: 63.4 })
    open(tree)
    close(tree)
    expect(onChange).not.toHaveBeenCalled()
  })

  it("opens the next field on the keypad once the keypad was chosen, empty for an empty field", () => {
    const first = field()
    open(first.tree)
    tap(first.tree, "123")
    close(first.tree)
    expect(first.onChange).not.toHaveBeenCalled()
    const second = field()
    open(second.tree)
    tap(second.tree, "6")
    tap(second.tree, "5")
    close(second.tree)
    expect(second.onChange).toHaveBeenCalledWith(65)
  })

  it("clears a value emptied on the keypad", () => {
    rememberNumberEntryMode("keypad")
    const { tree, onChange } = field({ value: 63 })
    open(tree)
    tap(tree, "keypadClear")
    close(tree)
    expect(onChange).toHaveBeenCalledWith(null)
  })
})
