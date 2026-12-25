// Pure formatting helpers for the intraop timeline.
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { localTimeOf } from "@lospor/core/intraop-time"
import { caseClockOf } from "./case-clock"

/** On the case's clock (10.13.2), not the device's. */
export function formatTs(ts: string): string {
  return caseClockOf(new Date(ts))
}

/** On the case's clock (10.13.2), not the device's. */
export function formatHHMM(date = new Date()): string {
  return caseClockOf(date)
}

export function caseStartDateForHHMM(hhmm: string, now = new Date()): Date | null {
  const [hours, minutes] = hhmm.split(":").map(Number)
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null
  const date = new Date(now)
  date.setHours(hours, minutes, 0, 0)
  if (date.getTime() > now.getTime()) date.setDate(date.getDate() - 1)
  return date
}

export function fmtElapsed(ms: number, language = "en"): string {
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  if (language === "bg") return h > 0 ? `${h} ч ${m} мин` : `${m} мин`
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

// Up/down arrow when a value moved by >=5 units vs the previous reading.
export function trendArrow(cur?: number, prev?: number): string {
  if (cur == null || prev == null || Math.abs(cur - prev) < 5) return ""
  return cur > prev ? " ↑" : " ↓"
}

/** The time the Start at sheet opens on (10.9.0): the server clock's time in the case's zone, else the hospital's or this device's. */
export function startAtHhmm(caseZone: string | null | undefined, now: Date): string {
  const zone = clinicalTimeZone(caseZone)
  return (zone ? localTimeOf(now, zone) : null) ?? formatHHMM(now)
}
