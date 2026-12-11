import React from "react"
import { describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

vi.mock("@/lib/api", () => ({ apiJson: vi.fn(), apiFetch: vi.fn(), ApiError: class extends Error {} }))
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }))

import { PreopSummaryCaseActions, type SummaryCase } from "./PreopSummaryCaseActions"

const key = (k: string) => k
const shown = (summaryCase: SummaryCase) => JSON.stringify(render(
  <PreopSummaryCaseActions summaryCase={summaryCase} language="en" t={key as never} tc={key as never} onChanged={() => {}} />,
).toJSON())

describe("the case menu on the phone's preop summary (2026-12-11)", () => {
  it("gives the case's doctor the planned date, the nurses and cancelling", () => {
    const tree = shown({ id: "c1", status: "IN_PROGRESS", plannedSurgeryDate: "2026-12-14", capabilities: { canWrite: true, canAssignNurses: true } })
    expect(tree).toContain("preop-summary-planned-date")
    expect(tree).toContain("14.12.2026")
    expect(tree).toContain("preop-summary-nurses")
    expect(tree).toContain("preop-summary-cancel")
  })

  it("gives a senior nurse the nurses only", () => {
    const tree = shown({ id: "c1", status: "IN_PROGRESS", capabilities: { canWrite: true, isNurse: true, canAssignNurses: true } })
    expect(tree).toContain("preop-summary-nurses")
    expect(tree).not.toContain("preop-summary-planned-date")
    expect(tree).not.toContain("preop-summary-cancel")
  })

  it("offers to undo a cancelled procedure, and nothing to a reader who cannot write", () => {
    expect(shown({ id: "c1", status: "CANCELLED", capabilities: { canWrite: true } })).toContain("preop-summary-undo-cancel")
    expect(shown({ id: "c1", status: "IN_PROGRESS", capabilities: { canWrite: false } })).toBe("null")
  })
})
