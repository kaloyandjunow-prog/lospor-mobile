import { describe, expect, it } from "vitest"
import { COLLAPSE_RANGE, COLLAPSE_START, headerCollapseProgress } from "./header-collapse"

// The intraop header folds as the list scrolls; a short list must not fold it (10.13.2), or folding gives the list
// more room, the scroll is pulled back, the header opens and the table shakes.
const room = 140
const viewport = 500

describe("headerCollapseProgress", () => {
  it("folds a long list by the scroll alone", () => {
    const sizes = { contentHeight: 3000, viewportHeight: viewport, room, progress: 0 }
    expect(headerCollapseProgress(0, sizes)).toBe(0)
    expect(headerCollapseProgress(COLLAPSE_START, sizes)).toBe(0)
    expect(headerCollapseProgress(COLLAPSE_START + COLLAPSE_RANGE / 2, sizes)).toBeCloseTo(0.5)
    expect(headerCollapseProgress(1000, sizes)).toBe(1)
  })

  it("keeps the header open for a list too short to stay scrolled once folded", () => {
    // 120 px to scroll with the header open: folding would leave nothing.
    const sizes = { contentHeight: viewport + 120, viewportHeight: viewport, room, progress: 0 }
    for (const y of [0, 40, 80, 120]) expect(headerCollapseProgress(y, sizes)).toBe(0)
  })

  it("judges the length with the header open, whatever the fold it was measured with", () => {
    const content = viewport + COLLAPSE_START + COLLAPSE_RANGE + room
    expect(headerCollapseProgress(400, { contentHeight: content, viewportHeight: viewport, room, progress: 0 })).toBe(1)
    // Half folded: the viewport is room/2 taller, the list is the same length.
    expect(headerCollapseProgress(400, { contentHeight: content, viewportHeight: viewport + room / 2, room, progress: 0.5 })).toBe(1)
    expect(headerCollapseProgress(400, { contentHeight: content - 1, viewportHeight: viewport, room, progress: 0 })).toBe(0)
  })

  it("folds by the scroll alone when the sizes are not known", () => {
    expect(headerCollapseProgress(1000, { room, progress: 0 })).toBe(1)
    expect(headerCollapseProgress(1000, { contentHeight: 600, viewportHeight: 500, room: 0, progress: 0 })).toBe(1)
  })
})
