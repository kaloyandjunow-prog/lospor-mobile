import { describe, expect, it } from "vitest"
import { tabletIdleExpired } from "./tablet-idle"

describe("tablet idle sign-out", () => {
  it("signs out only once the hospital's idle time has passed", () => {
    const start = Date.UTC(2026, 11, 11, 8, 0)
    expect(tabletIdleExpired(start, start + 29 * 60_000, 30)).toBe(false)
    expect(tabletIdleExpired(start, start + 30 * 60_000, 30)).toBe(true)
  })
  it("never signs out when the hospital set no idle time", () => {
    expect(tabletIdleExpired(0, 10 * 24 * 3600_000, null)).toBe(false)
  })
})
