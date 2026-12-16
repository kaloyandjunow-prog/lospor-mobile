import { describe, expect, it } from "vitest"
import { keyboardInset } from "./keyboard-inset"

describe("the room the on-screen keyboard covers (10.16)", () => {
  it("is what lies below the visible area on an iPhone", () => {
    expect(keyboardInset({ innerHeight: 844, visualViewport: { height: 508, offsetTop: 0 } })).toBe(336)
    // Safari has slid the page up to show the field: that part is above, not under the keyboard.
    expect(keyboardInset({ innerHeight: 844, visualViewport: { height: 508, offsetTop: 100 } })).toBe(236)
  })

  it("is nothing where the page itself shrank (Android Chrome), with no keyboard, or for a browser bar", () => {
    expect(keyboardInset({ innerHeight: 508, visualViewport: { height: 508, offsetTop: 0 } })).toBe(0)
    expect(keyboardInset({ innerHeight: 844, visualViewport: { height: 844, offsetTop: 0 } })).toBe(0)
    expect(keyboardInset({ innerHeight: 844, visualViewport: { height: 790, offsetTop: 0 } })).toBe(0)
    expect(keyboardInset({ innerHeight: 844, visualViewport: null })).toBe(0)
  })
})
