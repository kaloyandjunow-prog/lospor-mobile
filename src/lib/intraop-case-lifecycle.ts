import { formatHHMM } from "./intraop-format"
import { INTRAOP_RESUME_WINDOW_SECONDS } from "@lospor/core/intraop-engine"
import { intraopResumeWindow } from "@lospor/core/intraop-commands"

export const CASE_RESUME_WINDOW_SECONDS = INTRAOP_RESUME_WINDOW_SECONDS

export function buildFinaliseCaseState(
  continuedItems: string[],
  endedAt = new Date(),
): {
  continuedItems: string[] | null
  endTime: string
  endedAt: Date
  resumeSecsLeft: number
} {
  return {
    continuedItems: continuedItems.length > 0 ? continuedItems : null,
    endTime: formatHHMM(endedAt),
    endedAt,
    resumeSecsLeft: CASE_RESUME_WINDOW_SECONDS,
  }
}

/**
 * A case reopened after it ended (9.12.1). Resume stays open for what is left
 * of the window after the saved end; a case ended automatically after 48 hours
 * can always be resumed, since nobody chose to end it. The rule is Core's, the
 * same as the web's; `nowMs` is the server-corrected clock (9.13.0).
 */
export function buildReopenedEndedState(
  endedAt: Date,
  autoEnded: boolean,
  nowMs: number,
): { resumeSecsLeft: number; resumeUnlimited: boolean } {
  const window = intraopResumeWindow(endedAt, nowMs, { autoEnded })
  return { resumeSecsLeft: window.secondsLeft, resumeUnlimited: window.unlimited }
}

export function buildResumeCaseState(): {
  endTime: string
  endedAt: Date | null
  resumeSecsLeft: number
  patch: { endTime: null; endedAt: null }
} {
  return {
    endTime: "",
    endedAt: null,
    resumeSecsLeft: 0,
    patch: { endTime: null, endedAt: null },
  }
}

/** Asked in the End case sheet itself (10.9.0): something still running, an entry after the end, a stop entered ahead. */
const SETTLED_IN_END_CASE: ReadonlySet<string> = new Set(["running_at_case_end", "entries_after_case_end", "unconfirmed_stops"])

/**
 * The blockers that keep End case from opening: all but what the sheet itself settles. Those still block leaving intraop
 * afterwards; they never keep closed the one sheet that settles them.
 */
export function endCaseOpeningBlockers<T extends { code: string }>(blockers: readonly T[]): T[] {
  return blockers.filter(issue => !SETTLED_IN_END_CASE.has(issue.code))
}

/**
 * What a silent refresh says about the case's end (10.18.0): "ended" or "resumed" when another device did it, else
 * null. It is news only when the server's end differs from the last one it gave this screen, so a read that comes
 * back before this screen's own End case or Resume has saved changes nothing.
 */
export function endNewsFromServer(input: {
  /** The end the server gave last time; undefined before the first read. */
  lastFromServer: number | null | undefined
  fromServer: Date | null
  onScreen: Date | null
}): "ended" | "resumed" | null {
  const next = input.fromServer?.getTime() ?? null
  if (input.lastFromServer === undefined || input.lastFromServer === next) return null
  if (next != null) return input.onScreen ? null : "ended"
  return input.onScreen ? "resumed" : null
}
