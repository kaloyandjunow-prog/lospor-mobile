import { describe, expect, it } from "vitest"
import { dashboardCaseMatches } from "./dashboard-case-search"

describe("dashboardCaseMatches", () => {
  const tonsils = { caseCode: "C-7", preop: { plannedProcedure: "Тонзилектомия", procedureGroups: ["Tonsillectomy"], diagnosisCodes: ["J35.1"] } }
  it("finds a case by its everyday name, its code, and everything while nothing is typed", () => {
    expect(dashboardCaseMatches("сливици", "Тонзилектомия", tonsils)).toBe(true)
    expect(dashboardCaseMatches("c-7", "Тонзилектомия", tonsils)).toBe(true)
    expect(dashboardCaseMatches("", "Тонзилектомия", tonsils)).toBe(true)
    expect(dashboardCaseMatches("апендицит", "Тонзилектомия", tonsils)).toBe(false)
  })
})
