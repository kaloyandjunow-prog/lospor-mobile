import { describe, expect, it } from "vitest"

import { autoFillVitalEventId } from "./intraop-autofill-id"

describe("the id of an auto-filled row", () => {
  it("is the same for the same row however it is written", () => {
    const row = "2026-12-01T18:30:00.000Z"
    expect(autoFillVitalEventId(row)).toBe(autoFillVitalEventId("2026-12-01T18:30:00Z"))
    expect(autoFillVitalEventId(row)).toBe(autoFillVitalEventId("2026-12-01T20:30:00+02:00"))
    expect(autoFillVitalEventId(row)).toBe(`autofill-${Date.parse(row)}`)
  })

  it("differs between rows, and fits the 200 characters a server accepts", () => {
    const first = autoFillVitalEventId("2026-12-01T18:30:00.000Z")
    const second = autoFillVitalEventId("2026-12-01T18:35:00.000Z")
    expect(first).not.toBe(second)
    expect(first.length).toBeLessThan(200)
  })

  it("refuses something that is not a time rather than inventing an id", () => {
    expect(() => autoFillVitalEventId("not a time")).toThrow(RangeError)
  })
})
