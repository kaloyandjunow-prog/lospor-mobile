import { describe, expect, it } from "vitest"
import { caseScreenActions, dashboardMenuActions, type CaseActionInput } from "./case-actions"

const STARTED = { startedAt: "2026-10-28T08:00:00.000Z" }
const menu = (input: Partial<CaseActionInput>) => dashboardMenuActions({ writable: true, ...input })

describe("the dashboard's long-press menu", () => {
  it("offers an open case everything an editor needs", () => {
    expect(menu({ status: "DRAFT" })).toEqual({
      print: false, cancel: "available", undoCancel: false, remove: true, theatre: false, handOver: true, withdrawHandover: false,
      plannedDate: true, handOverToNurse: false, assignNurses: true, takeCase: false, takeOver: false,
    })
  })

  // 10.8.0: an anaesthesia nurse only passes her place on to another nurse.
  it("offers a nurse nothing but the hand-over to another nurse", () => {
    expect(menu({ status: "IN_PROGRESS", nurse: true })).toEqual({
      print: false, cancel: null, undoCancel: false, remove: false, theatre: false, handOver: false, withdrawHandover: false,
      plannedDate: false, handOverToNurse: true, assignNurses: false, takeCase: false, takeOver: false,
    })
  })

  it("keeps the cancellation in place, inactive, once anaesthesia has started (an instant or a legacy wall clock)", () => {
    expect(menu({ status: "IN_PROGRESS", intraop: STARTED }).cancel).toBe("inactive")
    expect(menu({ status: "IN_PROGRESS", intraop: { startTime: "08:00" } }).cancel).toBe("inactive")
    expect(menu({ status: "IN_PROGRESS", intraop: { startedAt: null, startTime: null } }).cancel).toBe("available")
  })

  it("closes a cancelled procedure like a finished case: undo only, no delete, handover or second cancellation", () => {
    expect(menu({ status: "CANCELLED" })).toMatchObject({ cancel: null, undoCancel: true, remove: false, handOver: false, print: false })
  })

  it("offers a finished case its printout and nothing to change", () => {
    expect(menu({ status: "COMPLETE", intraop: STARTED })).toMatchObject({ print: true, cancel: null, undoCancel: false, remove: false, handOver: false })
  })

  it("offers someone who cannot edit the case no change at all", () => {
    for (const status of ["DRAFT", "CANCELLED"]) {
      expect(menu({ status, writable: false })).toMatchObject({ cancel: null, undoCancel: false, remove: false, handOver: false })
    }
  })

  it("offers the theatre only while it can change, and the withdrawal instead of a second handover", () => {
    expect(menu({ status: "DRAFT", theatreChangeable: true }).theatre).toBe(true)
    expect(menu({ status: "DRAFT", pendingTransfer: true })).toMatchObject({ handOver: false, withdrawHandover: true })
  })
})

describe("the case screen", () => {
  it("edits an open case, and opens its timetable live", () => {
    expect(caseScreenActions({ status: "IN_PROGRESS", writable: true })).toEqual({ edit: true, timetableReadOnly: false })
  })

  it("reads a cancelled procedure or a finished case, with its timetable read-only", () => {
    expect(caseScreenActions({ status: "CANCELLED", writable: true })).toEqual({ edit: false, timetableReadOnly: true })
    expect(caseScreenActions({ status: "COMPLETE", writable: true })).toEqual({ edit: false, timetableReadOnly: true })
  })

  it("edits nothing for someone who cannot edit the case", () => {
    expect(caseScreenActions({ status: "DRAFT", writable: false }).edit).toBe(false)
  })
})

describe("taking a colleague's case over (10.15.2)", () => {
  const head = { status: "IN_PROGRESS", writable: true, canTakeOver: true }
  it("is offered where the server says so, on an open case with no handover waiting", () => {
    expect(dashboardMenuActions(head).takeOver).toBe(true)
    expect(dashboardMenuActions({ ...head, canTakeOver: undefined }).takeOver).toBe(false)
    expect(dashboardMenuActions({ ...head, status: "COMPLETE" }).takeOver).toBe(false)
    expect(dashboardMenuActions({ ...head, status: "CANCELLED" }).takeOver).toBe(false)
    expect(dashboardMenuActions({ ...head, pendingTransfer: true }).takeOver).toBe(false)
    expect(dashboardMenuActions({ ...head, nurse: true }).takeOver).toBe(false)
  })
})

describe("nurses, a senior nurse and who takes a case (2026-11-23)", () => {
  const open = { status: "IN_PROGRESS", writable: false, nurse: true }
  it("lets a nurse put herself on a case that has no nurse, and not on one that has", () => {
    expect(dashboardMenuActions({ ...open, nursesOnCase: 0 }).takeCase).toBe(true)
    expect(dashboardMenuActions({ ...open, nursesOnCase: 2 }).takeCase).toBe(false)
    expect(dashboardMenuActions({ ...open, status: "COMPLETE", nursesOnCase: 0 }).takeCase).toBe(false)
  })
  it("offers a senior nurse the nurses of the case, a plain nurse her own hand-over", () => {
    expect(dashboardMenuActions({ ...open, writable: true, canAssignNurses: true }).assignNurses).toBe(true)
    expect(dashboardMenuActions({ ...open, writable: true, canAssignNurses: true }).handOverToNurse).toBe(false)
    expect(dashboardMenuActions({ ...open, writable: true }).handOverToNurse).toBe(true)
    expect(dashboardMenuActions({ ...open, writable: true }).assignNurses).toBe(false)
  })
  it("offers a doctor the nurses only on the cases she may place them on", () => {
    expect(dashboardMenuActions({ status: "IN_PROGRESS", writable: true, canAssignNurses: false }).assignNurses).toBe(false)
    expect(dashboardMenuActions({ status: "IN_PROGRESS", writable: true, canAssignNurses: true }).assignNurses).toBe(true)
  })
})
