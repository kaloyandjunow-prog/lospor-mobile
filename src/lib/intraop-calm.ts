import type { LogEvent } from "@/lib/intraop-log-event"
import type { RunningItem } from "@/lib/intraop-running"

/**
 * The new ("calm") intraop layout's arithmetic (10.13.0). Presentation only: it reads what the chart already
 * holds and decides how to draw it; nothing here writes or changes an event.
 */

export type CalmAddAction = "vital" | "drug" | "infusion" | "fluid" | "agent" | "gas" | "jet" | "event" | "lab"

/** Where the case stands at a moment, read from what was charted up to it. */
export type CalmPhase = "pre" | "induction" | "maintenance" | "emergence"

// Stored labels are the catalogue's English ones; the Bulgarian names are kept in case an older entry carries them.
const EMERGENCE = new Set(["procedure ended", "extubated", "край на процедурата", "екстубация"])
const MAINTENANCE = new Set(["incision", "procedure started", "оперативен разрез", "начало на процедурата"])
const INDUCTION = new Set(["induction", "sedation started", "mask vent", "intubated", "увод", "начало на седация", "маскова вентилация", "интубация"])

function labelOf(event: LogEvent): string {
  return String(event.label ?? event.name ?? "").trim().toLowerCase()
}

/**
 * The phase at `at`: the procedure's end or an extubation is emergence, an incision or a procedure start is
 * maintenance, an induction (or any drug or agent given) is induction, and before all that the case is "pre".
 * Only entries up to `at` count, so a past row keeps the phase it had.
 */
export function calmPhaseAt(log: readonly LogEvent[], at: number): CalmPhase {
  let phase: CalmPhase = "pre"
  const rank: Record<CalmPhase, number> = { pre: 0, induction: 1, maintenance: 2, emergence: 3 }
  const raise = (next: CalmPhase) => { if (rank[next] > rank[phase]) phase = next }
  for (const event of log) {
    if (Date.parse(event.ts) > at) continue
    const label = labelOf(event)
    if (event.type === "clinical_event") {
      if (EMERGENCE.has(label)) raise("emergence")
      else if (MAINTENANCE.has(label)) raise("maintenance")
      else if (INDUCTION.has(label)) raise("induction")
    } else if (event.type === "drug" || event.type === "agent_start" || event.type === "infusion_start") {
      raise("induction")
    }
  }
  return phase
}

const PHASE_FIRST: Record<CalmPhase, CalmAddAction[]> = {
  pre: ["vital", "drug", "fluid", "event"],
  induction: ["drug", "vital", "agent", "event"],
  maintenance: ["vital", "drug", "fluid", "event"],
  emergence: ["drug", "vital", "event", "fluid"],
}

const ALL_ACTIONS: CalmAddAction[] = ["vital", "drug", "infusion", "fluid", "agent", "gas", "jet", "lab", "event"]

/**
 * The four add buttons the phase most likely needs, and the rest behind "More" in the classic order. Nothing is
 * ever hidden: every action is in one of the two lists. Jet only when its sheet is switched on.
 */
export function calmAddActions(phase: CalmPhase, jetOn: boolean): { main: CalmAddAction[]; more: CalmAddAction[] } {
  const main = PHASE_FIRST[phase]
  const more = ALL_ACTIONS.filter(action => !main.includes(action) && (action !== "jet" || jetOn))
  return { main, more }
}

/** One lane per running item over the whole chart, in the order they first appear, so a strip never moves. */
export type CalmLane = { id: string; name: string; color: string }

export function calmLanes(chartRows: readonly number[], runningByCol: ReadonlyMap<number, readonly RunningItem[]>): CalmLane[] {
  const lanes: CalmLane[] = []
  const seen = new Set<string>()
  for (const col of chartRows) {
    for (const item of runningByCol.get(col) ?? []) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      lanes.push({ id: item.id, name: item.name ?? item.label, color: item.color })
    }
  }
  return lanes
}

/**
 * Stretches of three or more empty rows fold into one short line. Only rows before now fold (an ended case has no
 * now, so any of its rows may): the now row and the hour ahead stay, as do rows with anything in them.
 * Returns, for each folded stretch, its first and last column, keyed by the first.
 */
export function calmFolds(
  chartRows: readonly number[],
  isEmpty: (col: number) => boolean,
  currentCol: number,
  unfolded: ReadonlySet<number> = new Set(),
  minRun = 3,
): Map<number, number> {
  const folds = new Map<number, number>()
  let runStart: number | null = null
  let runEnd: number | null = null
  const close = () => {
    if (runStart !== null && runEnd !== null && runEnd - runStart + 1 >= minRun && !unfolded.has(runStart)) folds.set(runStart, runEnd)
    runStart = null
    runEnd = null
  }
  for (const col of chartRows) {
    const foldable = (currentCol < 0 || col < currentCol) && isEmpty(col)
    if (foldable && runEnd !== null && col === runEnd + 1) runEnd = col
    else if (foldable) { close(); runStart = col; runEnd = col }
    else close()
  }
  close()
  return folds
}

export const CALM_FOLD_HEIGHT = 32

/** The height of every row in list order (a folded stretch: its first row is the fold line, the rest are 0). */
export function calmRowHeights(chartRows: readonly number[], rowHeight: number, folds: ReadonlyMap<number, number>): number[] {
  const heights: number[] = []
  let foldEnd = -Infinity
  for (const col of chartRows) {
    const end = folds.get(col)
    if (end !== undefined) { heights.push(CALM_FOLD_HEIGHT); foldEnd = end; continue }
    heights.push(col <= foldEnd ? 0 : rowHeight)
  }
  return heights
}

/** Running offsets for FlatList's getItemLayout. */
export function calmRowOffsets(heights: readonly number[]): number[] {
  const offsets: number[] = []
  let at = 0
  for (const height of heights) { offsets.push(at); at += height }
  return offsets
}

/**
 * The bars of the sideways view: each item's columns, split where its dose or setting changes so every piece can
 * say what ran in it. A planned piece (a start ahead, or the way to a planned stop) is dashed.
 */
export type CalmSegment = { startCol: number; endCol: number; dose: string; dashed: boolean; item: RunningItem }
export type CalmLaneBars = { lane: CalmLane; segments: CalmSegment[] }

export function calmLaneBars(
  chartRows: readonly number[],
  runningByCol: ReadonlyMap<number, readonly RunningItem[]>,
  lanes: readonly CalmLane[],
): CalmLaneBars[] {
  return lanes.map(lane => {
    const segments: CalmSegment[] = []
    for (const col of chartRows) {
      const item = (runningByCol.get(col) ?? []).find(candidate => candidate.id === lane.id)
      if (!item) continue
      const dose = item.dose ?? ""
      const dashed = !!(item.planned || item.plannedStop || item.towardsPlannedStop || item.projected)
      const last = segments[segments.length - 1]
      if (last && last.endCol === col - 1 && last.dose === dose && last.dashed === dashed) {
        last.endCol = col
        last.item = item
      } else {
        segments.push({ startCol: col, endCol: col, dose, dashed, item })
      }
    }
    return { lane, segments }
  })
}

/**
 * Five minutes in the sideways view, in pixels, when the case is longer than the screen: wide enough for a reading
 * of the vitals grid ("36.6") in 12 px type (10.17.0; was 20).
 */
export const CALM_LANE_COL_W = 34

/**
 * The sideways view scrolls with the finger. A case that fits is stretched across the screen and does not move;
 * a longer one is drawn at CALM_LANE_COL_W per five minutes and opens with now two thirds of the way along.
 * `min` is the furthest the content can move left (0 or less); offsets run from `min` to 0.
 */
export function calmLaneScroll(colCount: number, viewWidth: number, anchorIndex: number): { colW: number; min: number; initial: number } {
  if (colCount <= 0 || viewWidth <= 0) return { colW: CALM_LANE_COL_W, min: 0, initial: 0 }
  if (colCount * CALM_LANE_COL_W <= viewWidth) return { colW: viewWidth / colCount, min: 0, initial: 0 }
  const min = viewWidth - colCount * CALM_LANE_COL_W
  return { colW: CALM_LANE_COL_W, min, initial: clampLaneOffset(viewWidth * 2 / 3 - anchorIndex * CALM_LANE_COL_W, min) }
}

export function clampLaneOffset(offset: number, min: number): number {
  return Math.min(0, Math.max(min, offset))
}
