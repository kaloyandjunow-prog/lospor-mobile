import { afterEach, describe, expect, it } from "vitest"
import { setDeploymentClockZone } from "@lospor/core/clinical-zone"
import { caseClockOf, caseClockParts, setActiveCaseZone } from "./case-clock"
import { formatDateHHMM } from "./intraop-projection"
import { formatHHMM, formatTs } from "./intraop-format"

// Times on the case's clock, never the device's (10.13.2): 06:30 UTC on a December day is 08:30 in Sofia.
const instant = new Date("2026-12-11T06:30:00.000Z")

afterEach(() => { setActiveCaseZone(null); setDeploymentClockZone(null) })

describe("the case clock", () => {
  it("reads the hospital's zone whatever the device's", () => {
    setDeploymentClockZone("Europe/Sofia")
    expect(caseClockOf(instant)).toBe("08:30")
    expect(formatDateHHMM(instant)).toBe("08:30")
    expect(formatHHMM(instant)).toBe("08:30")
    expect(formatTs(instant.toISOString())).toBe("08:30")
    expect(caseClockParts(instant)).toEqual({ hour: 8, minute: 30 })
  })

  it("prefers the case's own zone, and lets it go when the screen leaves", () => {
    setDeploymentClockZone("Europe/Sofia")
    setActiveCaseZone("Europe/London")
    expect(formatDateHHMM(instant)).toBe("06:30")
    setActiveCaseZone(null)
    expect(formatDateHHMM(instant)).toBe("08:30")
  })

  it("ignores a zone that is not one", () => {
    setDeploymentClockZone("Europe/Sofia")
    setActiveCaseZone("Mars/Base")
    expect(formatDateHHMM(instant)).toBe("08:30")
  })
})
