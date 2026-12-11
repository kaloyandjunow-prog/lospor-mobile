import { describe, expect, it } from "vitest"
import { onTiltChange, tiltFromGravity } from "./phone-turn"

// Turning the phone opens the lane view of the new layout; turning it back closes it (10.13.2).
describe("tiltFromGravity", () => {
  it("reads upright, both sideways ways, and nothing for a phone lying flat", () => {
    expect(tiltFromGravity(0.3, 9.7)).toBe("upright")
    expect(tiltFromGravity(9.6, 0.5)).toBe(1)
    expect(tiltFromGravity(-9.6, 0.5)).toBe(-1)
    expect(tiltFromGravity(0.2, 0.4)).toBeNull()
    // Halfway round is neither.
    expect(tiltFromGravity(6.9, 6.9)).toBeNull()
  })

  it("reads Safari's opposite signs the same way", () => {
    expect(tiltFromGravity(-9.6, -0.5, -1)).toBe(1)
    expect(tiltFromGravity(0.3, -9.7, -1)).toBe("upright")
  })
})

describe("onTiltChange", () => {
  const closed = { isOpen: false, popupOpen: false }
  const open = { isOpen: true, popupOpen: false }

  it("opens on a turn from upright, either way", () => {
    expect(onTiltChange("upright", 1, closed)).toBe("open")
    expect(onTiltChange("upright", -1, closed)).toBe("open")
  })

  it("does not open for a phone already held sideways, nor over a popup", () => {
    expect(onTiltChange(null, 1, closed)).toBeNull()
    expect(onTiltChange("upright", 1, { isOpen: false, popupOpen: true })).toBeNull()
  })

  it("turns the open view round with the phone and closes it when the phone is upright again", () => {
    expect(onTiltChange(1, -1, open)).toBe("turn")
    expect(onTiltChange(1, "upright", open)).toBe("close")
    // Opened with the button while upright: holding the phone upright does not close it.
    expect(onTiltChange(null, "upright", open)).toBeNull()
    expect(onTiltChange("upright", "upright", open)).toBeNull()
  })
})
