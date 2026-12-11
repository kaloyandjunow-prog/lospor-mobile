import { ASPIRATION_RISK_LABELS, fastingCategoryLabel, fastingOrderText, fastingOverview } from "@lospor/core/fasting"
import { resolvedTimeZone } from "@lospor/core/intraop-time"

/**
 * Nil by mouth on the summary (10.14.0), read by Core's fastingOverview as
 * the web's sheet and the intraop record read it: a planned case's order
 * (also in words for the ward), or an emergency's last intakes with from when
 * it counts as fasted; and the full-stomach reasons, whichever it is.
 */
export function preopFastingSummary(preop: Record<string, unknown>, opts: {
  language: "en" | "bg"
  clinicalMode?: unknown
  timeZone?: string | null
  hospitalHours?: Partial<Record<string, number>> | null
  /** The pregnancy answer, from the printed questionnaire. */
  pregnant?: boolean
}) {
  const overview = fastingOverview({ ...preop, clinicalMode: opts.clinicalMode }, { timeZone: opts.timeZone ?? resolvedTimeZone() ?? "UTC", hospitalHours: opts.hospitalHours, pregnant: opts.pregnant })
  return {
    order: overview.order.map(row => ({ ...row, label: fastingCategoryLabel(row.category, opts.language) })),
    orderText: fastingOrderText(overview.order, opts.language),
    fastedFrom: overview.fastedFrom.map(row => ({ ...row, label: fastingCategoryLabel(row.category, opts.language) })),
    intakeUnknown: overview.intakeUnknown,
    fullStomach: overview.fullStomach.map(key => ASPIRATION_RISK_LABELS[key][opts.language]),
  }
}
