import { describe, expect, it } from "vitest"
import { applyAnswer, mergeForSection, savedSectionValues, withWholeTiming } from "./section-conflict-values"

const names = (asked: { field: string }[]) => asked.map(item => item.field)

describe("a form saved here after another device changed it", () => {
  it("keeps both when each changed another field, and asks only for the same one", () => {
    const { send, asked } = mergeForSection("intraop", {
      base: { urineMl: null, bloodLossMl: 100, positions: ["SUPINE"] },
      mine: { urineMl: 200, bloodLossMl: 150, positions: ["SUPINE", "SITTING"] },
      theirs: { urineMl: null, bloodLossMl: 300, positions: ["SUPINE", "PRONE"] },
    })
    expect(names(asked)).toEqual(["bloodLossMl"])
    expect(send.urineMl).toBe(200)
    expect(send.positions).toEqual(expect.arrayContaining(["SUPINE", "SITTING", "PRONE"]))
  })

  it("does not ask about a time that is only written another way on the server", () => {
    const { asked } = mergeForSection("intraop", {
      base: { startTime: "08:00" }, mine: { startTime: "08:10" }, theirs: { startTime: "1970-01-01T08:10:00.000Z" },
    })
    expect(asked).toEqual([])
  })

  it("asks once about the start, and the answer takes the whole of it", () => {
    const mine = { startTime: "08:10", startedAt: "2026-12-29T06:10:00.000Z" }
    const { send, asked } = mergeForSection("intraop", {
      base: { startTime: "08:00", startedAt: "2026-12-29T06:00:00.000Z" }, mine,
      theirs: { startTime: "1970-01-01T08:20:00.000Z", startedAt: "2026-12-29T06:20:00.000Z" },
    })
    expect(names(asked)).toEqual(["startTime"])
    applyAnswer("intraop", send, { mine, base: {} }, "startTime", "replace")
    expect(send).toMatchObject(mine)
    applyAnswer("intraop", send, { mine, base: {} }, "startTime", "keep")
    expect(send).toEqual({})
  })

  it("never puts together an age from two devices", () => {
    const { asked } = mergeForSection("preop", {
      base: { ageValue: 5, ageUnit: "YEARS" }, mine: { ageValue: 6, ageUnit: "YEARS" }, theirs: { ageValue: 5, ageUnit: "MONTHS" },
    })
    expect(names(asked)).toEqual(["ageValue"])
  })

  it("does not ask about a calculated score", () => {
    const { asked } = mergeForSection("preop", { base: { bmi: 20 }, mine: { bmi: 22 }, theirs: { bmi: 24 } })
    expect(asked).toEqual([])
  })

  it("sends the end together with the rest of the timing, as the length is worked out from it", () => {
    const whole = withWholeTiming("intraop", { endTime: "10:00" }, { timezone: "Europe/Sofia" },
      { startTime: "1970-01-01T08:00:00.000Z", startedAt: "2026-12-29T06:00:00.000Z", endTime: null })
    expect(whole).toEqual({ endTime: "10:00", startTime: "08:00", startedAt: "2026-12-29T06:00:00.000Z", timezone: "Europe/Sofia" })
    expect(withWholeTiming("intraop", { urineMl: 1 }, {}, {})).toEqual({ urineMl: 1 })
  })

  it("reads the postop record as this phone saves it", () => {
    expect(savedSectionValues("postop", { postop: { disposition: "ICU", recoveryHeartRate: 88 } })).toMatchObject({ disposition: "ICU", recoveryHeartRate: 88 })
    expect(savedSectionValues("postop", {})).toBeNull()
  })
})
