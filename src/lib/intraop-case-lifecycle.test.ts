import { describe, expect, it } from "vitest"
import { buildFinaliseCaseState, buildReopenedEndedState, buildResumeCaseState, endNewsFromServer, CASE_RESUME_WINDOW_SECONDS } from "./intraop-case-lifecycle"

describe("buildFinaliseCaseState", () => {
  it("builds end-case state with local end time and continued items", () => {
    const endedAt = new Date(2026, 6, 1, 9, 5)
    expect(buildFinaliseCaseState(["Propofol"], endedAt)).toEqual({
      continuedItems: ["Propofol"],
      endTime: "09:05",
      endedAt,
      resumeSecsLeft: CASE_RESUME_WINDOW_SECONDS,
    })
  })

  it("uses null continued items when none are selected", () => {
    expect(buildFinaliseCaseState([], new Date(2026, 6, 1, 9, 5)).continuedItems).toBeNull()
  })
})

describe("buildResumeCaseState", () => {
  it("builds reset state and the endTime null patch", () => {
    expect(buildResumeCaseState()).toEqual({
      endTime: "",
      endedAt: null,
      resumeSecsLeft: 0,
      patch: { endTime: null, endedAt: null },
    })
  })
})

// 9.12.1: an ended case reopened on the phone looked still running, offered
// End case again (which moved the saved end to now) and never offered Resume.
describe("buildReopenedEndedState", () => {
  const endedAt = new Date("2026-09-26T12:00:00.000Z")

  it("leaves what is left of the resume window after the saved end", () => {
    expect(buildReopenedEndedState(endedAt, false, endedAt.getTime() + 10 * 60_000))
      .toEqual({ resumeSecsLeft: 20 * 60, resumeUnlimited: false })
  })

  it("offers no Resume once the window has passed", () => {
    expect(buildReopenedEndedState(endedAt, false, endedAt.getTime() + 45 * 60_000))
      .toEqual({ resumeSecsLeft: 0, resumeUnlimited: false })
  })

  it("always offers Resume for a case ended automatically after 48 hours", () => {
    expect(buildReopenedEndedState(endedAt, true, endedAt.getTime() + 3 * 24 * 60 * 60_000))
      .toEqual({ resumeSecsLeft: 0, resumeUnlimited: true })
  })
})

describe("what keeps End case from opening (10.9.0)", () => {
  it("is not what the sheet itself settles: a running infusion, an entry after now, a stop entered ahead", async () => {
    const { evaluateIntraopReadiness } = await import("@lospor/core/clinical-validation")
    const { endCaseOpeningBlockers } = await import("./intraop-case-lifecycle")
    const start = "2026-11-29T08:00:00.000Z"
    const now = "2026-11-29T10:00:00.000Z"
    const readiness = evaluateIntraopReadiness({
      startedAt: start,
      techniques: ["GENERAL"],
      endedAt: now,
      keyEvents: [
        { id: "i1", ts: "2026-11-29T08:10:00.000Z", type: "infusion_start", infId: "prop", name: "Propofol", rate: "4", unit: "mg/kg/hr" },
        { id: "p1", ts: "2026-11-29T10:30:00.000Z", type: "drug", name: "Ondansetron", dose: "4", unit: "mg" },
      ],
    })
    const codes = readiness.blockers.map(issue => issue.code)
    expect(codes).toContain("running_at_case_end")
    expect(codes).toContain("entries_after_case_end")
    expect(endCaseOpeningBlockers(readiness.blockers).map(issue => issue.code)).toEqual([])
  })

  it("still keeps it closed for what the sheet cannot settle, such as no start", async () => {
    const { evaluateIntraopReadiness } = await import("@lospor/core/clinical-validation")
    const { endCaseOpeningBlockers } = await import("./intraop-case-lifecycle")
    const readiness = evaluateIntraopReadiness({ techniques: ["GENERAL"], endedAt: "2026-11-29T10:00:00.000Z" })
    expect(endCaseOpeningBlockers(readiness.blockers).map(issue => issue.code)).toContain("missing_start_time")
  })
})

describe("endNewsFromServer (10.18.0)", () => {
  const end = new Date("2026-12-25T10:00:00.000Z")
  it("hears of a case ended or resumed on another device", () => {
    expect(endNewsFromServer({ lastFromServer: null, fromServer: end, onScreen: null })).toBe("ended")
    expect(endNewsFromServer({ lastFromServer: end.getTime(), fromServer: null, onScreen: end })).toBe("resumed")
  })
  it("ignores a read from before this screen's own Resume or End case was saved", () => {
    expect(endNewsFromServer({ lastFromServer: end.getTime(), fromServer: end, onScreen: null })).toBeNull()
    expect(endNewsFromServer({ lastFromServer: null, fromServer: null, onScreen: end })).toBeNull()
  })
  it("has no news on the first read, or when this screen already shows the end", () => {
    expect(endNewsFromServer({ lastFromServer: undefined, fromServer: end, onScreen: null })).toBeNull()
    expect(endNewsFromServer({ lastFromServer: null, fromServer: end, onScreen: end })).toBeNull()
  })
})
