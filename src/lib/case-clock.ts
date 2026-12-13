import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { isValidTimeZone, localTimeOf } from "@lospor/core/intraop-time"

/**
 * The clock the open case is read in (10.13.2): the case's own zone, then the hospital's (Status), then this device's
 * (Core's `clinicalTimeZone`). The timetable, its rows, the event list and the wheels used the device's clock: a tablet
 * left on UTC showed and wrote every time two hours early in Sofia. The intraop screen sets the case's zone when it
 * opens a case and clears it when it leaves; elsewhere the hospital's zone applies.
 */
let activeZone: string | null = null

export function setActiveCaseZone(zone: string | null | undefined): void {
  activeZone = zone && isValidTimeZone(zone) ? zone : null
}

export function caseClockZone(): string | null {
  return clinicalTimeZone(activeZone)
}

/** "HH:MM" of an instant on the case's clock; the device's clock only where no zone can be read at all. */
export function caseClockOf(date: Date): string {
  const zone = caseClockZone()
  const zoned = zone ? localTimeOf(date, zone) : null
  return zoned ?? `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

/** The hour and minute of an instant on the case's clock, for a wheel that opens on it. */
export function caseClockParts(date: Date): { hour: number; minute: number } {
  const [hour, minute] = caseClockOf(date).split(":").map(Number)
  return { hour: hour ?? 0, minute: minute ?? 0 }
}
