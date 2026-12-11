import {
  ASPIRATION_RISK_LABELS,
  fastedFromTimes,
  fastingCategoryLabel,
  fastingPolicyFor,
  fullStomachReasons,
  type FastingCategory,
  type FastingIntake,
} from "@lospor/core/fasting"
import { resolvedTimeZone } from "@lospor/core/intraop-time"

/**
 * Nil by mouth on the summary (10.14.0), as the web's sheet prints it: a
 * planned case's order, or an emergency's last intakes with from when it
 * counts as fasted; and the full-stomach reasons, whichever it is.
 */
export function preopFastingSummary(preop: Record<string, unknown>, opts: {
  language: "en" | "bg"
  clinicalMode?: unknown
  timeZone?: string | null
  hospitalHours?: Partial<Record<string, number>> | null
}) {
  const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : []
  const child = list<{ category: FastingCategory; hoursBefore: number }>(preop.pediatricFasting)
  // The API keeps only one population's assignment, so whichever is filled is the case's.
  const assignments = child.length > 0 ? child : list<{ category: FastingCategory; hoursBefore: number }>(preop.adultFasting)
  const population = opts.clinicalMode === "PEDIATRIC" || child.length > 0 ? "PEDIATRIC" : "ADULT"
  const emergency = preop.emergencySurgery === true
  const intakes = list<FastingIntake>(preop.fastingIntake)
  const unknown = preop.fastingIntakeUnknown === true
  // An emergency shows its record; one without a record still shows any order it holds.
  const record = emergency && (intakes.length > 0 || unknown)
  const zone = opts.timeZone ?? resolvedTimeZone() ?? "UTC"
  return {
    order: record ? [] : assignments.map(row => ({ category: row.category, label: fastingCategoryLabel(row.category, opts.language), hoursBefore: row.hoursBefore })),
    fastedFrom: record
      ? fastedFromTimes(intakes, fastingPolicyFor(population, opts.hospitalHours), zone).map(row => ({ ...row, label: fastingCategoryLabel(row.category, opts.language) }))
      : [],
    intakeUnknown: record && unknown,
    fullStomach: fullStomachReasons({ emergency, intakeUnknown: unknown, risks: list<string>(preop.aspirationRiskFactors) })
      .map(key => ASPIRATION_RISK_LABELS[key][opts.language]),
  }
}
