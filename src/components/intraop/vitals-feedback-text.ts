import type { IntraopVitalKey } from "@lospor/core/intraop-vitals"
import { intraopVitalCheck } from "@lospor/core/value-checks"
import type { VitalEntryFeedback } from "@/lib/intraop-vital-entry"

/** The message under a vital field: a hard error, else Core's "Are you sure?", else nothing. */
export function vitalFeedbackText(
  feedback: VitalEntryFeedback,
  field: IntraopVitalKey,
  tc: (key: never) => string,
  ageDays: number | null,
  locale: string,
): { text: string; error: boolean } | null {
  const say = tc as (key: string) => string
  if (feedback.errors[field]) {
    const text = field === "bis" ? say("vsErrorBis")
      : field === "tofRatio" ? say("vsErrorTofRatio")
      : field === "spO2" ? say("vsErrorSpo2")
      : field === "systolic" || field === "diastolic" || field === "heartRate"
        ? say("vsErrorWholeNonnegative")
        : field === "etco2" ? say("vsErrorNonnegative")
        : say("vsErrorNumber")
    return { text, error: true }
  }
  const text = intraopVitalCheck(field, feedback.values[field], ageDays, locale, feedback.values)
  return text ? { text, error: false } : null
}
