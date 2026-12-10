import { describe, expect, it } from "vitest"
import { contextLinkInstant } from "./context-link-time"

// 10.9.0: a time typed on a context question is placed inside the case, after its start.
// The case began 23:50 UTC; the question is from 23:58; it is now 00:03 the next day.
const NOW = new Date("2026-11-02T00:03:00.000Z")
const link = { suggestedAt: "2026-11-01T23:58:00.000Z", timeZone: "UTC", startedAt: "2026-11-01T23:50:00.000Z" }

describe("a time typed on a context question", () => {
  it("is the next day for a time after midnight, not twenty-three hours before the question", () => {
    expect(contextLinkInstant(link, "00:01", NOW)).toBe("2026-11-02T00:01:00.000Z")
  })
  it("is the same evening for a time between the start and midnight", () => {
    expect(contextLinkInstant(link, "23:55", NOW)).toBe("2026-11-01T23:55:00.000Z")
  })
  it("is refused before the case started, and for a time that is not one", () => {
    expect(contextLinkInstant(link, "23:45", NOW)).toBeNull()
    expect(contextLinkInstant(link, "25:00", NOW)).toBeNull()
    expect(contextLinkInstant(link, "soon", NOW)).toBeNull()
  })
  it("is refused when it would be after now, which is not yet charted", () => {
    expect(contextLinkInstant(link, "02:00", NOW)).toBeNull()
  })
  it("reads the zone of the case, not the device's", () => {
    // 02:00 in Sofia (UTC+2 in November) is 00:00 UTC, ten minutes after the case began at 23:50 UTC.
    const sofia = { suggestedAt: "2026-11-02T00:20:00.000Z", timeZone: "Europe/Sofia", startedAt: "2026-11-01T23:50:00.000Z" }
    expect(contextLinkInstant(sofia, "02:00", new Date("2026-11-02T00:30:00.000Z"))).toBe("2026-11-02T00:00:00.000Z")
  })
  it("keeps the old reading for a case that has not started: the day of the question", () => {
    const unstarted = { suggestedAt: "2026-11-01T10:00:00.000Z", timeZone: "UTC", startedAt: null }
    expect(contextLinkInstant(unstarted, "09:30", NOW)).toBe("2026-11-01T09:30:00.000Z")
  })
})

describe("a case saved without its own zone", () => {
  it("reads the typed time in the hospital's zone, the one the question shows it in", async () => {
    const { setDeploymentClockZone } = await import("@lospor/core/clinical-zone")
    setDeploymentClockZone("Europe/Sofia")
    try {
      // 12:00 in Sofia in December is 10:00 UTC, not 12:00 UTC.
      expect(contextLinkInstant({ suggestedAt: "2026-12-10T09:30:00.000Z", timeZone: null }, "12:00", new Date("2026-12-10T11:00:00.000Z"))).toBe("2026-12-10T10:00:00.000Z")
    } finally {
      setDeploymentClockZone(null)
    }
  })
})
