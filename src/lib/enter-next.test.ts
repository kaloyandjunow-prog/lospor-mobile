// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { installEnterToNext, movesOnWithEnter, nextField } from "./enter-next"

/** jsdom draws nothing: every field counts as on screen unless it is hidden. */
function field(parent: HTMLElement, attrs: Record<string, string> = {}, tag: "input" | "textarea" = "input") {
  const element = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value)
  element.getClientRects = () => (element.hidden ? [] : [{}]) as unknown as DOMRectList
  parent.appendChild(element)
  return element
}

function enter(target: HTMLElement) {
  const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

describe("Enter goes on to the next field (10.16)", () => {
  let uninstall: () => void
  beforeEach(() => { document.body.innerHTML = ""; uninstall = installEnterToNext() })
  afterEach(() => uninstall())

  it("moves from the heart rate to the blood pressure, and closes the keyboard after the last field", () => {
    const hr = field(document.body, { inputmode: "numeric" })
    const sys = field(document.body, { inputmode: "numeric" })
    hr.focus()
    expect(hr.getAttribute("enterkeyhint")).toBe("next")
    expect(enter(hr).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(sys)
    expect(sys.getAttribute("enterkeyhint")).toBe("done")
    enter(sys)
    expect(document.activeElement).not.toBe(sys)
  })

  it("labels every field of the form when one gets the focus, so the key never changes on a field already focused", () => {
    const a = field(document.body)
    const b = field(document.body)
    a.focus()
    expect(b.getAttribute("enterkeyhint")).toBe("done")
    let changed = 0
    new MutationObserver(records => { changed += records.length }).observe(b, { attributes: true })
    enter(a)
    expect(document.activeElement).toBe(b)
    return Promise.resolve().then(() => expect(changed).toBe(0))
  })

  it("focuses the next field without the browser's own scroll, which made the list move twice", () => {
    const a = field(document.body)
    const b = field(document.body)
    const seen: (FocusOptions | undefined)[] = []
    const focus = b.focus.bind(b)
    b.focus = (options?: FocusOptions) => { seen.push(options); focus(options) }
    a.focus()
    enter(a)
    expect(seen).toEqual([{ preventScroll: true }])
  })

  it("moves on even when the field's own handler stops the key, as react-native-web's does", () => {
    const a = field(document.body)
    const b = field(document.body)
    a.addEventListener("keydown", event => { event.stopPropagation(); if (!event.defaultPrevented) a.blur() })
    a.focus()
    enter(a)
    expect(document.activeElement).toBe(b)
  })

  it("skips a hidden or read-only field, and never leaves a popup for the screen behind it", () => {
    const behind = field(document.body)
    const popup = document.createElement("div")
    popup.setAttribute("aria-modal", "true")
    document.body.appendChild(popup)
    const first = field(popup)
    const hidden = field(popup); hidden.hidden = true
    const locked = field(popup); locked.readOnly = true
    const last = field(popup)
    expect(nextField(first)).toBe(last)
    expect(nextField(last)).toBeNull()
    expect(nextField(behind)).toBe(first)
  })

  it("leaves Enter to a field with its own: search, go, send, done, a box of several lines, data-no-next", () => {
    for (const hint of ["search", "go", "send", "done"]) expect(movesOnWithEnter(field(document.body, { enterkeyhint: hint }))).toBe(false)
    expect(movesOnWithEnter(field(document.body, {}, "textarea"))).toBe(false)
    const box = document.createElement("div"); box.setAttribute("data-no-next", ""); document.body.appendChild(box)
    expect(movesOnWithEnter(field(box))).toBe(false)
    const search = field(document.body, { enterkeyhint: "search" })
    search.focus()
    expect(enter(search).defaultPrevented).toBe(false)
    expect(search.getAttribute("enterkeyhint")).toBe("search")
  })
})
