import { describe, expect, it } from "vitest"

import { gasRowSatisfied } from "./gas-row-satisfied"

const since = "2026-12-01T10:00:00.000Z"
const gas = (type: string, minutes: number, fio2: number | null) => ({ type, ts: new Date(Date.parse(since) + minutes * 60_000).toISOString(), fio2 })

describe("a card's oxygen row", () => {
  it("is open until the oxygen has been set to its target after the complication", () => {
    expect(gasRowSatisfied([], since, 100)).toBe(false)
    expect(gasRowSatisfied([gas("gas_start", -5, 100)], since, 100)).toBe(false) // before the complication
    expect(gasRowSatisfied([gas("gas_change", 1, 100)], since, 100)).toBe(true)
  })

  it("opens again when the oxygen was turned down afterwards", () => {
    expect(gasRowSatisfied([gas("gas_change", 1, 100), gas("gas_change", 6, 50)], since, 100)).toBe(false)
    expect(gasRowSatisfied([gas("gas_change", 6, 50), gas("gas_change", 1, 100)], since, 100)).toBe(false)
  })

  it("ignores events that are not gas settings", () => {
    expect(gasRowSatisfied([{ type: "vital", ts: gas("x", 2, 0).ts }], since, 100)).toBe(false)
  })
})
