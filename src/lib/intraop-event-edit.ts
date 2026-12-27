import { isValidTimeZone, localTimeOf } from "@lospor/core/intraop-time"
import type { LogEvent } from "./intraop-log-event"
import { formatTs } from "./intraop-format"

/** The edited amount: a drug's dose, or the volume of a fluid bolus. */
export function editedAmount(event: LogEvent, amount: string): Partial<LogEvent> {
  if (event.type === "drug") return { dose: amount }
  const volumeMl = Math.round(Number(amount))
  return event.bolus && Number.isFinite(volumeMl) && volumeMl > 0 ? { bagVolumeMl: volumeMl, volume: String(volumeMl) } : {}
}

/** The editor opens on the entry's time in the case zone (10.9.0), not the phone's; without a zone, the phone's, as before. */
export function intraopEventEditDraft(event: LogEvent, timeZone?: string | null): { dose: string; time: string } {
  const zoned = timeZone && isValidTimeZone(timeZone) ? localTimeOf(new Date(event.ts), timeZone) : null
  return {
    dose: event.type === "drug" ? (event.dose ?? "") : event.bolus ? String(event.bagVolumeMl ?? event.volume ?? "") : "",
    time: zoned ?? formatTs(event.ts),
  }
}

export function applyIntraopEventEdit(
  log: LogEvent[],
  eventId: string,
  editTime: string,
  editDose: string,
  /** A typed "HH:MM" as the instant it means in the case; null when it belongs to no day of it. Without it, the event's own day. */
  instantOf?: (hhmm: string) => string | null,
): LogEvent[] {
  return log.map(event => {
    if (event.id !== eventId) return event
    const [hours, minutes] = editTime.split(":").map(Number)
    const nextTs = new Date(event.ts)
    const resolved = instantOf && !Number.isNaN(hours) && !Number.isNaN(minutes) ? instantOf(`${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`) : undefined
    // A time that belongs to no day of the case leaves the event where it was.
    if (resolved === null) return event
    if (resolved) nextTs.setTime(Date.parse(resolved))
    else if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
      nextTs.setHours(hours)
      nextTs.setMinutes(minutes)
    }
    const ts = nextTs.toISOString()
    // A time changed by hand is exact (10.9.0): an arrest dose loses its approximate mark.
    const { timeApproximate: _approximate, ...exact } = event
    return {
      ...(ts !== event.ts ? exact : event),
      ...editedAmount(event, editDose),
      ts,
    }
  })
}
