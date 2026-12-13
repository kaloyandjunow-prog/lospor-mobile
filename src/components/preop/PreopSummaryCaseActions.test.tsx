import React from "react"
import { act } from "react-test-renderer"
import { describe, expect, it, vi } from "vitest"
import { render } from "@/test/render"

const apiFetch = vi.hoisted(() => vi.fn())
vi.mock("@/lib/api", () => ({ apiJson: vi.fn(), apiFetch, getAuthenticatedAccountId: async () => "me", ApiError: class extends Error {} }))
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }))
vi.mock("@/lib/use-operating-theatres", () => ({
  useOperatingTheatres: () => ({ config: { enabled: true, theatres: [{ id: "t1", name: "Theatre 1" }] }, reload: async () => {} }),
  assignCaseTheatre: vi.fn(),
  TheatreChangedError: class extends Error {},
}))

import { PreopSummaryCaseActions, type SummaryCase } from "./PreopSummaryCaseActions"

const key = (k: string) => k
/** The menu as it opens from its one button. */
function menu(summaryCase: SummaryCase | null, canWrite = true) {
  const tree = render(
    <PreopSummaryCaseActions summaryCase={summaryCase} canWrite={canWrite} language="en" t={key as never} tc={key as never}
      printLabel="preopSummaryPrint" printing={false} onPrint={() => {}} onEdit={() => {}} onHandover={() => {}} onChanged={() => {}} />,
  )
  act(() => { tree.root.findByProps({ testID: "preop-summary-actions" }).props.onPress() })
  return JSON.stringify(tree.toJSON())
}

describe("one case menu on the phone's preop summary (2026-12-11)", () => {
  it("holds everything for the case's doctor: edit, print, hand over, theatre, date, nurses, team, cancel", () => {
    const tree = menu({ id: "c1", status: "IN_PROGRESS", plannedSurgeryDate: "2026-12-14", capabilities: { canWrite: true, canAssignNurses: true }, theatre: { id: null, name: null, changeable: true } })
    for (const id of ["edit", "print", "handover", "theatre", "planned-date", "nurses", "team", "cancel"]) expect(tree).toContain(`preop-summary-${id}`)
    expect(tree).toContain("14.12.2026")
  })

  it("gives a senior nurse the nurses, printing and the team, but no date, theatre or cancelling", () => {
    const tree = menu({ id: "c1", status: "IN_PROGRESS", capabilities: { canWrite: true, isNurse: true, canAssignNurses: true }, theatre: { id: null, name: null, changeable: true } }, false)
    expect(tree).toContain("preop-summary-nurses")
    expect(tree).toContain("preop-summary-print")
    for (const id of ["planned-date", "theatre", "cancel", "edit", "handover"]) expect(tree).not.toContain(`preop-summary-${id}"`)
  })

  it("lets the head of department assign a colleague's case to herself, and reloads the summary (10.15.2)", async () => {
    apiFetch.mockResolvedValue({ ok: true })
    const onChanged = vi.fn()
    const tree = render(
      <PreopSummaryCaseActions summaryCase={{ id: "c1", status: "IN_PROGRESS", capabilities: { canWrite: true, canTakeOver: true } }} canWrite language="en" t={key as never} tc={key as never}
        printLabel={null} printing={false} onPrint={() => {}} onEdit={() => {}} onHandover={() => {}} onChanged={onChanged} />,
    )
    act(() => { tree.root.findByProps({ testID: "preop-summary-actions" }).props.onPress() })
    await act(async () => { await tree.root.findByProps({ testID: "preop-summary-take-over" }).props.onPress() })
    expect(apiFetch).toHaveBeenCalledWith("/api/cases/c1/transfer", { method: "POST", body: JSON.stringify({ toUserId: "me" }) })
    expect(onChanged).toHaveBeenCalled()
    expect(menu({ id: "c1", status: "IN_PROGRESS", capabilities: { canWrite: true } })).not.toContain("preop-summary-take-over")
  })

  it("offers to undo a cancelled procedure", () => {
    expect(menu({ id: "c1", status: "CANCELLED", capabilities: { canWrite: true } }, false)).toContain("preop-summary-undo-cancel")
  })

  it("still prints when the case could not be read (offline)", () => {
    const tree = menu(null)
    expect(tree).toContain("preop-summary-print")
    expect(tree).not.toContain("preop-summary-team")
  })
})
