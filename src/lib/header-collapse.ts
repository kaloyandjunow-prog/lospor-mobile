/** The intraop header starts to fold after this much scroll, and is folded at COLLAPSE_START + COLLAPSE_RANGE. */
export const COLLAPSE_START = 18
export const COLLAPSE_RANGE = 152

/**
 * How far the intraop header is folded (0 open, 1 folded) for a list scrolled to `y`.
 *
 * Folding the header makes the list taller by `room` px. A short list (a case that has just started, with its
 * empty rows folded) then has less to scroll than it had, the browser pulls the scroll back, the header opens
 * again and the list shrinks: the table shook while it was scrolled (10.13.2). So the header folds only for a list
 * long enough to stay scrolled once it is fully folded; a shorter one keeps the header open and scrolls under it.
 *
 * `progress` is the fold the list was measured with (its viewport was `room * progress` taller than with the
 * header open). Without sizes (a host that does not report them) it folds by the scroll alone, as before.
 */
export function headerCollapseProgress(
  y: number,
  sizes: { contentHeight?: number; viewportHeight?: number; room: number; progress: number },
): number {
  const scrolled = Math.max(0, y)
  const byScroll = Math.max(0, Math.min(1, (scrolled - COLLAPSE_START) / COLLAPSE_RANGE))
  const { contentHeight, viewportHeight, room, progress } = sizes
  if (!contentHeight || !viewportHeight || room <= 0) return byScroll
  const overflowWithHeaderOpen = contentHeight - (viewportHeight - room * progress)
  return overflowWithHeaderOpen >= COLLAPSE_START + COLLAPSE_RANGE + room ? byScroll : 0
}
