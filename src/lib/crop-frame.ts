/**
 * The frame drawn over a lab photo to choose what is sent. Positions are fractions of the upright photo,
 * so they hold at any screen size. The PWA and the web keep the same copy of this file.
 */
export type CropFrame = { x: number; y: number; width: number; height: number }

/** Which sides a drag moves; all false with `move` true shifts the whole frame. */
export type CropPart = { left: boolean; right: boolean; top: boolean; bottom: boolean; move: boolean }

/** A report prints the patient at the top and signatures at the bottom: both start outside the frame. */
export const START_FRAME: CropFrame = { x: 0.04, y: 0.16, width: 0.92, height: 0.72 }

export const MIN_SIDE = 0.08

/** How far from an edge, in screen pixels, a finger still takes hold of it. */
const REACH = 28

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

/** What a touch at (x, y), in fractions, takes hold of on a photo shown at `size` pixels. */
export function cropPartAt(x: number, y: number, frame: CropFrame, size: { width: number; height: number }): CropPart | null {
  const axis = (at: number, from: number, length: number, pixels: number) => {
    const before = (at - from) * pixels
    const after = (at - from - length) * pixels
    if (before < -REACH || after > REACH) return null
    // Inside, an edge takes at most a third, so a small frame can still be moved.
    const inner = Math.min(REACH, length * pixels / 3)
    return { start: before <= inner, end: -after <= inner }
  }
  const across = axis(x, frame.x, frame.width, size.width)
  const down = axis(y, frame.y, frame.height, size.height)
  if (!across || !down) return null
  const part = { left: across.start, right: across.end, top: down.start, bottom: down.end }
  return { ...part, move: !part.left && !part.right && !part.top && !part.bottom }
}

/** The frame after dragging a part by (dx, dy) fractions from where the drag began; it never leaves the photo. */
export function dragCropFrame(start: CropFrame, part: CropPart, dx: number, dy: number): CropFrame {
  if (part.move) {
    return { ...start, x: clamp(start.x + dx, 0, 1 - start.width), y: clamp(start.y + dy, 0, 1 - start.height) }
  }
  let left = start.x
  let right = start.x + start.width
  let top = start.y
  let bottom = start.y + start.height
  if (part.left) left = clamp(left + dx, 0, right - MIN_SIDE)
  if (part.right) right = clamp(right + dx, left + MIN_SIDE, 1)
  if (part.top) top = clamp(top + dy, 0, bottom - MIN_SIDE)
  if (part.bottom) bottom = clamp(bottom + dy, top + MIN_SIDE, 1)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** The pixels to cut out of a photo of this size, and the size to send them at. */
export function cropPixels(frame: CropFrame, width: number, height: number, maxSide: number) {
  const x = Math.round(clamp(frame.x, 0, 1) * width)
  const y = Math.round(clamp(frame.y, 0, 1) * height)
  const w = Math.max(1, Math.min(width - x, Math.round(frame.width * width)))
  const h = Math.max(1, Math.min(height - y, Math.round(frame.height * height)))
  const scale = Math.min(1, maxSide / Math.max(w, h))
  return { x, y, width: w, height: h, outWidth: Math.max(1, Math.round(w * scale)), outHeight: Math.max(1, Math.round(h * scale)) }
}
