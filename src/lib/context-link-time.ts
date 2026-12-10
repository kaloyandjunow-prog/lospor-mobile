import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { instantFromLocalTime } from "@lospor/core/intraop-time"
import { instantWithinCase } from "@lospor/core/time-entry"

/**
 * The instant a time typed on a context question means (10.9.0), or null when it cannot be charted.
 *
 * With a case that has started, in its own zone: the first such time after the start, not later than now. A case from 23:50
 * and a typed 00:05 is the next day, 23:55 five minutes after the start, and 23:45 is before the case and refused. Without a
 * start the question is only a guess about the day, so the time is placed on the day of the suggestion. The zone is the
 * case's, then the hospital's, then the device's (`clinicalTimeZone`), the same one the question shows its time in.
 */
export function contextLinkInstant(
  link: { suggestedAt: string; timeZone?: string | null; startedAt?: string | null },
  typed: string,
  now: Date,
): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(typed.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  const zone = clinicalTimeZone(link.timeZone)
  if (zone && link.startedAt) {
    return instantWithinCase({ hour: hours, minute: minutes }, { timeZone: zone, startedAt: new Date(link.startedAt), now })?.toISOString() ?? null
  }
  const base = new Date(link.suggestedAt)
  const zoned = zone ? instantFromLocalTime(base, `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`, zone) : null
  if (zoned) return zoned.toISOString()
  base.setHours(hours, minutes, 0, 0)
  return Number.isFinite(base.getTime()) ? base.toISOString() : null
}
