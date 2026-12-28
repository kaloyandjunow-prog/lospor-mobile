import type { RowSummary } from "@/lib/intraop-running"

/**
 * How tall a row of the vertical timetable is once tapped wide, naming everything entered in its five minutes
 * (10.20.0). The list scrolls to a row by adding heights up, so they are worked out from the text, not measured.
 */
export const ROW_LINE_HEIGHT = 17
/** Around an entry: its tinted box, and the gap to the next one. */
export const ENTRY_BOX = { padding: 2, gap: 3, stripe: 3, inset: 6 }
const ENTRY_SIDES = ENTRY_BOX.stripe + 2 * ENTRY_BOX.inset
export const ROW_TOP_PADDING = 12
const ROW_PADDING = 2 * ROW_TOP_PADDING
const PILL_HEIGHT = 22
const SAVE_BADGE_HEIGHT = 12
/** The hour, the time line and the padding beside the words. */
const ROW_SIDES = 82
/** A 12 px letter, on the wide side: a line too many is a little air, a line too few cuts what was entered. */
const LETTER_WIDTH = 6.8

export function rowTextWidth(screenWidth: number, stripsWidth: number): number {
  return Math.max(120, screenWidth - ROW_SIDES - stripsWidth)
}

/** The lines a text takes, breaking between words as the screen does. */
export function rowTextLines(text: string, width: number): number {
  const room = Math.max(1, Math.floor(width / LETTER_WIDTH))
  let lines = 1
  let used = 0
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = used === 0 ? word.length : used + 1 + word.length
    if (next <= room) { used = next; continue }
    if (used > 0) lines++
    lines += Math.ceil(word.length / room) - 1
    used = word.length % room || Math.min(word.length, room)
  }
  return lines
}

export const entryLines = (text: string, width: number): number => rowTextLines(text, width - ENTRY_SIDES)

/** The readings of one line: two spaces apart. */
export const rowReadings = (parts: readonly string[]): string => parts.join("  ")

/** Whether the row has anything to name: an empty one has nothing to open wide. */
export function hasRowWords(summary: RowSummary, hasLabs: boolean): boolean {
  const { criticalParts, normalParts, entries } = summary.full ?? { ...summary, entries: summary.drugParts }
  return hasLabs || criticalParts.length + normalParts.length + entries.length > 0
}

export function wideRowHeight(minimum: number, summary: RowSummary, width: number, hasLabs: boolean): number {
  const { criticalParts, normalParts, entries } = summary.full ?? { ...summary, entries: [] }
  const texts = [criticalParts, normalParts].filter(parts => parts.length > 0).map(rowReadings)
  const lines = texts.reduce((total, text) => total + rowTextLines(text, width), 0)
  const boxes = entries.reduce((total, entry) => total + entryLines(entry.text, width) * ROW_LINE_HEIGHT + 2 * ENTRY_BOX.padding + ENTRY_BOX.gap, 0)
  return Math.max(minimum, lines * ROW_LINE_HEIGHT + boxes + ROW_PADDING + SAVE_BADGE_HEIGHT + (hasLabs ? PILL_HEIGHT : 0))
}

/** The wide row folds half as fast as the list is scrolled, and only while it can be seen: out of sight it would shift what is read. */
export function wideRowAfterScroll({ height, minimum, moved, onScreen }: { height: number; minimum: number; moved: number; onScreen: boolean }): number {
  return onScreen ? Math.max(minimum, height - moved / 2) : height
}

/** A finger that trembles on a tap moves the list a few pixels; that much does not fold the row. */
const NUDGE = 4

/** When the scrolling stops: whether the row goes on to fold, or was only nudged. */
export function wideRowFoldsOn(height: number, full: number): boolean {
  return full - height >= NUDGE
}
