import { daysBetweenDateKeys, endInstantForWallClock, localDateKey } from "@lospor/core/intraop-time"

const GRACE_MS = 60_000

/**
 * The end a clock time means on a running case, when that end has come (10.12.4): of the instants with that clock time
 * on the days around today, after the start, the one nearest now; null when that one is still ahead (a planned end).
 * A planned end's day is not reused: a case with a planned end tomorrow, ended at a time passed today, ends today.
 */
export function endThatHasCome(startedAt: Date, hhmm: string, timeZone: string, now: Date): Date | null {
  const startKey = localDateKey(startedAt, timeZone)
  const todayKey = localDateKey(now, timeZone)
  const today = startKey && todayKey ? daysBetweenDateKeys(startKey, todayKey) : null
  if (today == null) return null
  let nearest: Date | null = null
  for (const offset of [today - 1, today, today + 1]) {
    if (offset < 0) continue
    const at = endInstantForWallClock(startedAt, hhmm, timeZone, offset)
    if (!at || at.getTime() <= startedAt.getTime()) continue
    if (!nearest || Math.abs(at.getTime() - now.getTime()) < Math.abs(nearest.getTime() - now.getTime())) nearest = at
  }
  return nearest && nearest.getTime() <= now.getTime() + GRACE_MS ? nearest : null
}
