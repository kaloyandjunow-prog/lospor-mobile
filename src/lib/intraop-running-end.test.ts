import { describe, expect, it } from "vitest"
import { endThatHasCome } from "./intraop-running-end"

const SOFIA = "Europe/Sofia"
// Sofia is UTC+3 in October.
const at = (iso: string) => new Date(iso)

describe("the end a clock time means on a running case", () => {
  it("is today's time when it has passed", () => {
    expect(endThatHasCome(at("2026-10-16T05:00:00Z"), "09:00", SOFIA, at("2026-10-16T07:00:00Z"))?.toISOString()).toBe("2026-10-16T06:00:00.000Z")
  })

  it("is nothing while the time is still ahead: that is a planned end", () => {
    expect(endThatHasCome(at("2026-10-16T05:00:00Z"), "11:00", SOFIA, at("2026-10-16T07:00:00Z"))).toBeNull()
  })

  it("ignores a planned end's next day: a case started at 22:00 ended at 23:15 ends that evening", () => {
    // Start 22:00, now 23:30 the same evening.
    expect(endThatHasCome(at("2026-10-15T19:00:00Z"), "23:15", SOFIA, at("2026-10-15T20:30:00Z"))?.toISOString()).toBe("2026-10-15T20:15:00.000Z")
  })

  it("past midnight, takes last evening's time and this morning's", () => {
    const start = at("2026-10-15T19:00:00Z")
    const now = at("2026-10-15T21:30:00Z") // 00:30 on the 16th
    expect(endThatHasCome(start, "23:50", SOFIA, now)?.toISOString()).toBe("2026-10-15T20:50:00.000Z")
    expect(endThatHasCome(start, "00:10", SOFIA, now)?.toISOString()).toBe("2026-10-15T21:10:00.000Z")
  })

  it("never an end at or before the start", () => {
    expect(endThatHasCome(at("2026-10-16T05:00:00Z"), "08:00", SOFIA, at("2026-10-16T07:00:00Z"))).toBeNull()
  })
})
