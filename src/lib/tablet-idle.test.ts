import { describe, expect, it } from "vitest"
import { tabletIdleExpired } from "./tablet-activity"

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

describe("the idle time a tablet enforces", () => {
  it("follows Status: none when the tablet is not registered or no time is set", async () => {
    const { idleMinutesOf } = await import("./tablet-idle")
    expect(idleMinutesOf({ available: true, idleLogoutMinutes: 30 })).toBe(30)
    expect(idleMinutesOf({ available: true, idleLogoutMinutes: null })).toBeNull()
    expect(idleMinutesOf({ available: false, idleLogoutMinutes: 30 })).toBeNull()
  })
})
