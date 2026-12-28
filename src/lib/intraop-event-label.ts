import { formatMessage } from "@/i18n/locale"
import type { LogEvent } from "@/lib/intraop-log-event"
import { plannedRowTime } from "@/lib/intraop-projection"
import { trendArrow } from "@/lib/intraop-format"
import { describeIntraopEvent } from "@lospor/core/intraop-summary"
import type { CvpUnit } from "@lospor/core/monitoring-values"
import { resolveIntraopEventLabel } from "@/lib/clinical-display"

export type EventLabel = { text: string; color: string; sub?: string }
export type EventLabelColors = {
  drugColor: (name: string) => string
  clinicalEventColor: (label: string) => string
  /** The fixed words of the log in the reader’s language (core describeIntraopEvent). */
  language?: string
  drugCategoryLabel?: (category: string) => string
  /** The unit the person reads a CVP in; it is stored as mmHg. */
  cvpUnit?: CvpUnit
}

export function buildEventLabel(
  event: LogEvent,
  previousVital: LogEvent | undefined,
  colors: EventLabelColors,
): EventLabel {
  const descriptor = describeIntraopEvent(event, {
    previousVital,
    trend: trendArrow,
    drugColor: colors.drugColor,
    clinicalEventColor: colors.clinicalEventColor,
    language: colors.language,
    drugCategoryLabel: colors.drugCategoryLabel,
    cvpUnit: colors.cvpUnit,
  })
  return {
    // The strength and the route with the dose: "2 mL" alone does not say what was given (10.18.0).
    text: descriptor.detail ? `${descriptor.text} (${descriptor.detail})` : descriptor.text,
    color: descriptor.color,
    sub: descriptor.sub,
  }
}

/** An entry in its five-minute row: a fluid given as a bolus says so, or it reads like a bag of the same fluid. */
export function rowEventText(event: Pick<LogEvent, "type" | "bolus">, text: string, bolusWord: string): string {
  return event.type === "fluid_start" && event.bolus ? `${bolusWord} ${text}` : text
}

const START_TYPES: ReadonlySet<string> = new Set(["infusion_start", "fluid_start", "agent_start", "gas_start", "jet_start"])

/** An entry as the wide row names it (10.20.0): a bag hung is not a volume given, and what is planned has not happened. */
export function fullRowText(event: Pick<LogEvent, "type" | "bolus" | "ts">, text: string, words: { started: string; planned: string }): string {
  const plannedFor = plannedRowTime(event.ts)
  if (plannedFor) return formatMessage(words.planned, { text, time: plannedFor })
  return START_TYPES.has(event.type) && !event.bolus ? `${text} · ${words.started}` : text
}

/**
 * A clinical event in the clinician's language (9.14.2).
 *
 * An event is saved under its English label -- the record and the research
 * export read that -- and the pill printed it as saved, so a Bulgarian
 * clinician who picked "Увод" saw "Induction". The base name is looked up in
 * the event list the picker showed, then in Core's event catalogue, then in
 * the labels the app writes itself; a "(...)" detail after it is kept as typed.
 */
export function localizedClinicalEventText(
  label: string,
  language: string,
  events: readonly { label: string; labelBg?: string | null }[],
  fixed: Readonly<Record<string, string>>,
): string {
  if (language !== "bg") return label
  const open = label.indexOf(" (")
  const base = open >= 0 ? label.slice(0, open) : label
  const detail = open >= 0 ? label.slice(open) : ""
  const named = events.find(event => event.label === base)?.labelBg
    || fixed[base]
    || resolveIntraopEventLabel(base, "bg")
  return `${named || base}${detail}`
}
