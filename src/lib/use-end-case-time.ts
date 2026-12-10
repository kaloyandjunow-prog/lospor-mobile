import { useState } from "react"
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { instantFromDateKey, isValidTimeZone, localDateKey, localTimeOf } from "@lospor/core/intraop-time"
import { serverNow } from "@/lib/server-clock"

export type EndCaseTimeError = "before_start" | "future" | "invalid"

/**
 * The end the End case sheet records (10.1.0): now, or a time chosen the way
 * Start at chooses one -- a day and a clock time -- so a case charted after
 * the fact ends when it really ended. Never before the start, and never after
 * now: this sheet ends the case, marks it ended and stops what runs at that time. A planned end after now is set on the
 * Time tab, the way the web's end chip sets one, and leaves the case running.
 */
export function endCaseInstant(input: {
  mode: "now" | "at"
  dayKey: string
  hhmm: string
  startedAt: Date | null
  timeZone: string | null
  now: Date
}): { endTs: string | null; error: EndCaseTimeError | null } {
  if (input.mode === "now") return { endTs: input.now.toISOString(), error: null }
  const zone = input.timeZone && isValidTimeZone(input.timeZone) ? input.timeZone : null
  if (!zone || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.hhmm)) return { endTs: null, error: "invalid" }
  const end = instantFromDateKey(input.dayKey, input.hhmm, zone)
  if (!end) return { endTs: null, error: "invalid" }
  // An end at the start itself is no end either: a sheet opened on the start's own time must be moved before it ends the case.
  if (input.startedAt && end.getTime() <= input.startedAt.getTime()) return { endTs: null, error: "before_start" }
  // A minute of grace: "now" typed as a clock time is not the future.
  if (end.getTime() > input.now.getTime() + 60_000) return { endTs: null, error: "future" }
  return { endTs: end.toISOString(), error: null }
}

/** An end the sheet opens on: a time given on the Time tab, or the end already saved. */
export type EndCasePreset = { dayKey: string; hhmm: string }

export function useEndCaseTime(startedAt: Date | null, timeZone: string | null, askedForEnd = false, preset: EndCasePreset | null = null) {
  const zone = clinicalTimeZone(timeZone)
  const now = serverNow()
  const todayKey = (zone && localDateKey(now, zone)) ?? now.toISOString().slice(0, 10)
  const startKey = startedAt && zone ? localDateKey(startedAt, zone) : null
  // Asked because the case was started days back (10.9.0): the end is a time to give, opening on the start's own day and time.
  const [mode, setMode] = useState<"now" | "at">(askedForEnd || preset ? "at" : "now")
  const [dayKey, setDayKey] = useState(preset?.dayKey ?? (askedForEnd && startKey ? startKey : todayKey))
  const [hhmm, setHhmm] = useState(() => preset?.hhmm ?? (zone && localTimeOf(askedForEnd && startedAt ? startedAt : now, zone)) ?? "")
  const result = endCaseInstant({ mode, dayKey, hhmm, startedAt, timeZone: zone, now })
  return { mode, setMode, dayKey, setDayKey, hhmm, setHhmm, todayKey, startKey, ...result }
}
