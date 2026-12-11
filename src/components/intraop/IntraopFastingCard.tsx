import { Text, View } from "react-native"
import { ASPIRATION_RISK_LABELS, fastingCategoryLabel, fastingOverview } from "@lospor/core/fasting"
import { fastingClockTimes } from "@lospor/core/pediatric"
import { PEDIATRIC_PREOP_LABELS } from "@/components/preop/pediatric-preop-labels"
import type { IntraopPreopSummary } from "@/lib/intraop-preop-summary"
import { useShade } from "@/theme/colors"

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.split(`{${key}}`).join(String(value)), template)

/**
 * Nil by mouth while the case runs (10.14.0), the same as the web's
 * IntraopFasting, for every case: the full-stomach warning first, then an
 * emergency's last intakes (red when the patient was not yet fasted at the
 * start of surgery), or an adult's order as clock times. A child's order
 * stays in the paediatric reference.
 */
export function IntraopFastingCard({ preop, language, surgeryStart, timezone }: {
  preop: IntraopPreopSummary
  language: string
  surgeryStart?: Date | null
  timezone?: string | null
}) {
  const shade = useShade()
  const lang = language === "bg" ? "bg" : "en"
  const labels = PEDIATRIC_PREOP_LABELS[lang]
  const pediatric = preop.clinicalMode === "PEDIATRIC"
  const overview = fastingOverview(preop, { timeZone: timezone, surgeryStart, pregnant: preop.pregnant })
  const adultOrder = pediatric ? [] : fastingClockTimes(overview.order as never, surgeryStart, timezone)
  if (overview.fullStomach.length === 0 && overview.fastedFrom.length === 0 && !overview.intakeUnknown && adultOrder.length === 0) return null
  const red = shade("#fca5a5")
  return (
    <View testID="intraop-fasting" style={{ gap: 6, marginBottom: 16 }}>
      {overview.fullStomach.length > 0 ? (
        <View testID="intraop-full-stomach" accessibilityRole="alert"
          style={{ borderWidth: 2, borderColor: shade("#dc2626"), backgroundColor: shade("#2a0f0f"), borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
          <Text style={{ color: red, fontSize: 18, fontWeight: "900", textTransform: "uppercase" }}>{labels.fullStomach}</Text>
          <Text style={{ color: red, fontSize: 13 }}>{overview.fullStomach.map(key => ASPIRATION_RISK_LABELS[key][lang]).join(", ")}</Text>
        </View>
      ) : null}
      {overview.intakeUnknown ? <Text style={{ color: red, fontSize: 14, fontWeight: "800" }}>{labels.intakeUnknownLine}</Text> : null}
      {overview.fastedFrom.map(row => (
        <Text key={row.category} testID={`intraop-fasted-${row.category}`}
          style={{ color: row.notFastedAtStart ? red : shade("#e2e8f0"), fontSize: 14, fontWeight: row.notFastedAtStart ? "800" : "500" }}>
          {fill(labels.fastedFrom, { category: fastingCategoryLabel(row.category, lang), last: row.lastClock, fasted: row.fastedClock })}
          {row.notFastedAtStart ? ` · ${labels.notFastedAtStart}` : ""}
        </Text>
      ))}
      {adultOrder.length > 0 ? (
        <View testID="intraop-npo-clock" style={{ gap: 2 }}>
          <Text style={{ color: shade("#94a3b8"), fontSize: 12, fontWeight: "800" }}>{labels.npoTitle}</Text>
          {adultOrder.map(row => (
            <Text key={row.category} style={{ color: shade("#e2e8f0"), fontSize: 14 }}>
              {fill(labels.npoStopBy, { category: fastingCategoryLabel(row.category as never, lang), time: row.clock, hours: row.hoursBefore })}
              {row.previousDay ? ` · ${labels.npoPreviousDay}` : ""}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  )
}
