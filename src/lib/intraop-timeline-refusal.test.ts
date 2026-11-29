import { describe, expect, it } from "vitest"

describe("a rule the server refused, by its code (10.9.0)", () => {
  it("is named for an entry before the start or after the end, and is none for another code", async () => {
    const { timelineCodeMessageKey } = await import("./intraop-timeline-refusal")
    expect(timelineCodeMessageKey("BEFORE_CASE_START")).toBe("timelineBeforeCaseStart")
    expect(timelineCodeMessageKey("AFTER_CASE_END")).toBe("timelineAfterCaseEnd")
    expect(timelineCodeMessageKey("FUTURE_VITAL")).toBe("timelineFutureVital")
    expect(timelineCodeMessageKey("SOMETHING_ELSE")).toBeNull()
    expect(timelineCodeMessageKey("toString")).toBeNull()
    expect(timelineCodeMessageKey(null)).toBeNull()
  })
})
