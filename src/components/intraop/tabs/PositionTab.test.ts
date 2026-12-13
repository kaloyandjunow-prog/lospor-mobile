import { describe, expect, it } from "vitest"
import { positionGrid } from "./PositionTab"

// 10.13.2: the tiles share the width and fill the height up to a cap; a short screen keeps them thumb-sized and scrolls.
describe("positionGrid", () => {
  it("fills a tablet's width in three columns and caps the tile height", () => {
    const grid = positionGrid(800, 980, 15)
    expect(grid.columns).toBe(3)
    expect(grid.tileW * 3 + 10 * 2 + 32).toBeLessThanOrEqual(800)
    expect(grid.tileW * 3 + 10 * 2 + 32).toBeGreaterThan(795)
    expect(grid.tileH).toBe(128)
  })

  it("uses two columns on a phone and never goes under a thumb's target", () => {
    const grid = positionGrid(390, 520, 15)
    expect(grid.columns).toBe(2)
    expect(grid.tileH).toBe(76)
  })
})
