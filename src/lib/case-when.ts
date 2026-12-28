import { calendarDayKey, caseDate, DASHBOARD_TIMEZONE, isSameCalendarDay } from "@lospor/core/dashboard-date-scope"
import { formatDateKeyShort, localTimeOf } from "@lospor/core/intraop-time"

/** When a case on the dashboard is from: the day, unless it is today, and the time anaesthesia started, once it has. */
export function caseWhenLabel(item: { createdAt: string; intraop?: { startedAt?: string | null } | null }, language: string, now = new Date()): string {
  const date = caseDate(item)
  if (Number.isNaN(date.getTime())) return ""
  const day = isSameCalendarDay(date, now) ? null : formatDateKeyShort(calendarDayKey(date), language === "bg" ? "bg" : "en")
  const time = item.intraop?.startedAt ? localTimeOf(date, DASHBOARD_TIMEZONE) : null
  return [day, time].filter(Boolean).join(" · ")
}
