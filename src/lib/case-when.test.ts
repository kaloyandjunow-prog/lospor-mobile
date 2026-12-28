import { describe, expect, it } from "vitest"
import { caseWhenLabel } from "./case-when"

describe("caseWhenLabel", () => {
  const now = new Date("2026-12-27T12:00:00Z")
  it("gives an older case its day, and one started today only its time", () => {
    expect(caseWhenLabel({ createdAt: "2026-12-20T08:00:00Z", intraop: { startedAt: "2026-12-25T10:27:05Z" } }, "bg", now)).toMatch(/25\.12 · 12:27$/)
    expect(caseWhenLabel({ createdAt: "2026-12-20T08:00:00Z", intraop: { startedAt: "2026-12-27T10:27:05Z" } }, "bg", now)).toBe("12:27")
  })
  it("gives a case not started yet the day it was opened, and nothing when that is today", () => {
    expect(caseWhenLabel({ createdAt: "2026-12-26T08:00:00Z" }, "en", now)).toMatch(/26\.12$/)
    expect(caseWhenLabel({ createdAt: "2026-12-27T08:00:00Z", intraop: null }, "en", now)).toBe("")
  })
})
