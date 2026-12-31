import { describe, expect, it } from "vitest"
import { cropPartAt, cropPixels, dragCropFrame, MIN_SIDE, START_FRAME } from "./crop-frame"

const frame = { x: 0.2, y: 0.2, width: 0.6, height: 0.6 }
const size = { width: 400, height: 400 }

describe("the frame over a lab photo", () => {
  it("starts with the top of the page outside it", () => {
    expect(START_FRAME.y).toBeGreaterThan(0.1)
    expect(START_FRAME.y + START_FRAME.height).toBeLessThan(1)
  })

  it("takes hold of a corner, an edge or the whole frame, and nothing far outside", () => {
    expect(cropPartAt(0.2, 0.2, frame, size)).toMatchObject({ left: true, top: true, right: false, bottom: false, move: false })
    expect(cropPartAt(0.8, 0.5, frame, size)).toMatchObject({ right: true, left: false, top: false, bottom: false })
    expect(cropPartAt(0.5, 0.5, frame, size)?.move).toBe(true)
    expect(cropPartAt(0.02, 0.5, frame, size)).toBeNull()
  })

  it("can still move a small frame", () => {
    const small = { x: 0.4, y: 0.4, width: MIN_SIDE, height: MIN_SIDE }
    expect(cropPartAt(0.44, 0.44, small, size)?.move).toBe(true)
  })

  it("keeps a moved frame whole and inside the photo", () => {
    const moved = dragCropFrame(frame, cropPartAt(0.5, 0.5, frame, size)!, 5, -5)
    expect(moved.x).toBeCloseTo(0.4)
    expect(moved.y).toBe(0)
    expect(moved.width).toBe(0.6)
  })

  it("never turns inside out or passes the photo's edge", () => {
    const corner = cropPartAt(0.8, 0.8, frame, size)!
    const closed = dragCropFrame(frame, corner, -5, -5)
    expect(closed.width).toBeCloseTo(MIN_SIDE)
    expect(closed.height).toBeCloseTo(MIN_SIDE)
    const open = dragCropFrame(frame, corner, 5, 5)
    expect(open.x + open.width).toBeCloseTo(1)
    expect(open.y + open.height).toBeCloseTo(1)
  })

  it("cuts only the framed pixels and scales them down only when they are too large", () => {
    expect(cropPixels({ x: 0.1, y: 0.5, width: 0.5, height: 0.25 }, 3000, 4000, 3000))
      .toEqual({ x: 300, y: 2000, width: 1500, height: 1000, outWidth: 1500, outHeight: 1000 })
    expect(cropPixels({ x: 0, y: 0, width: 1, height: 1 }, 3000, 4000, 3000)).toMatchObject({ outWidth: 2250, outHeight: 3000 })
  })
})
