import { describe, expect, it } from "vitest"

import { allowsContextMenu } from "./context-menu"

describe("where the long-press menu stays", () => {
  it("stays in a field that takes text, so a number copied from the hospital system can be pasted", () => {
    expect(allowsContextMenu({ tagName: "INPUT", type: "text" })).toBe(true)
    expect(allowsContextMenu({ tagName: "input" })).toBe(true)
    expect(allowsContextMenu({ tagName: "INPUT", type: "search" })).toBe(true)
    expect(allowsContextMenu({ tagName: "INPUT", type: "tel" })).toBe(true)
    expect(allowsContextMenu({ tagName: "TEXTAREA" })).toBe(true)
    expect(allowsContextMenu({ tagName: "DIV", isContentEditable: true })).toBe(true)
    expect(allowsContextMenu({ tagName: "SPAN", closest: (selector: string) => selector.includes("contenteditable") ? {} : null })).toBe(true)
  })

  it("is taken away everywhere else: the chart, buttons, checkboxes", () => {
    expect(allowsContextMenu({ tagName: "DIV" })).toBe(false)
    expect(allowsContextMenu({ tagName: "DIV", closest: () => null })).toBe(false)
    expect(allowsContextMenu({ tagName: "INPUT", type: "checkbox" })).toBe(false)
    expect(allowsContextMenu({ tagName: "INPUT", type: "button" })).toBe(false)
    expect(allowsContextMenu(null)).toBe(false)
    expect(allowsContextMenu("not an element")).toBe(false)
  })
})
