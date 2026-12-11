import { describe, expect, it } from "vitest"
import { preopFastingSummary } from "./preop-fasting-summary"

describe("nil by mouth on the PWA summary (10.14.0)", () => {
  it("shows a planned adult's order", () => {
    const summary = preopFastingSummary({ adultFasting: [{ category: "LIGHT_MEAL", hoursBefore: 6 }] }, { language: "bg" })
    expect(summary.order).toEqual([{ category: "LIGHT_MEAL", label: "Лека храна", hoursBefore: 6 }])
    expect(summary.orderText).toContain("Лека храна 6 h преди операцията")
    expect(summary.fullStomach).toEqual([])
  })

  it("shows an emergency's record, from when it is fasted, and a full stomach", () => {
    const summary = preopFastingSummary({
      emergencySurgery: true, adultFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }],
      fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T04:00:00.000Z" }],
    }, { language: "en", timeZone: "Europe/Sofia" })
    expect(summary.order).toEqual([])
    expect(summary.fastedFrom).toEqual([expect.objectContaining({ category: "CLEAR_FLUIDS", lastClock: "06:00", fastedClock: "08:00" })])
    expect(summary.fullStomach.length).toBeGreaterThan(0)
  })

  it("uses the hospital's own hours for when a patient counts as fasted", () => {
    const summary = preopFastingSummary({
      emergencySurgery: true, fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T04:00:00.000Z" }],
    }, { language: "en", timeZone: "Europe/Sofia", hospitalHours: { CLEAR_FLUIDS: 3 } })
    expect(summary.fastedFrom[0]?.fastedClock).toBe("09:00")
  })

  it("says when nobody knows the last intake", () => {
    expect(preopFastingSummary({ emergencySurgery: true, fastingIntakeUnknown: true }, { language: "en" }).intakeUnknown).toBe(true)
  })

  it("reads the aspiration risks from the record and the printed pregnancy answer", () => {
    const summary = preopFastingSummary({ comorbidities: [{ label: "ГЕРБ", code: "K21.9" }], currentMedications: [{ label: "Семаглутид" }] }, { language: "bg", pregnant: true })
    expect(summary.fullStomach).toEqual(["GLP-1 агонист", "Рефлукс / хиатална херния", "Бременност"])
  })
})
