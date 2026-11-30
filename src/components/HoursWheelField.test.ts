import { describe, expect, it } from "vitest"
import { onWheel } from "./HoursWheelField"

describe("a fasting value as the wheel shows it (10.9.2)", () => {
  it("is the nearest half hour, 0 to 24, so a value off the grid does not open on 0", () => {
    expect(onWheel(2.25)).toBe(2.5)
    expect(onWheel(2.2)).toBe(2)
    expect(onWheel(0)).toBe(0)
    expect(onWheel(30)).toBe(24)
    expect(onWheel(-3)).toBe(0)
    expect(onWheel(Number.NaN)).toBe(0)
  })
})
