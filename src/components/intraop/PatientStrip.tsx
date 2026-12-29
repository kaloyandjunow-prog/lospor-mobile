import { Text, View } from "react-native"
import { allergyRecords } from "@lospor/core/allergy-drug-check"
import type { IntraopPreopSummary } from "@/lib/intraop-preop-summary"
import { usePreferences } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"

const AGE_UNIT = {
  en: { DAYS: "d", MONTHS: "mo", YEARS: "y" },
  bg: { DAYS: "дни", MONTHS: "мес.", YEARS: "г." },
} as const

/** Who is on the table, in one line over the timeline (10.18.0): allergy in red first, then age, weight and ASA. */
export function PatientStrip({ preop, caseCode, procedure }: {
  preop: IntraopPreopSummary | null | undefined
  /** The record number and the operation, on a screen whose header does not name them. */
  caseCode?: string | null
  procedure?: string | null
}) {
  const shade = useShade()
  const { tc, language } = usePreferences()
  if (!preop) return null
  const units = AGE_UNIT[language === "bg" ? "bg" : "en"]
  const allergies = allergyRecords(preop).map(allergy => allergy.label)
  const allergyText = allergies.length > 0 || preop.allergies === true
    ? `⚠ ${tc("allergiesTitle")}${allergies.length > 0 ? `: ${allergies.join(", ")}` : ""}` : null
  const facts = [
    preop.clinicalMode === "PEDIATRIC" && preop.ageValue != null && preop.ageUnit ? `${preop.ageValue} ${units[preop.ageUnit]}` : preop.age != null ? `${preop.age} ${units.YEARS}` : null,
    preop.weight != null ? `${preop.weight} kg` : null,
    preop.asaScore ? `ASA ${preop.asaScore}` : null,
  ].filter(Boolean).join(" · ")
  const who = [caseCode, procedure].filter(Boolean).join(" · ")
  if (!allergyText && !facts && !who) return null
  return (<>
    {who ? <Text testID="patient-strip-case" numberOfLines={2} style={{ paddingHorizontal: 12, paddingTop: 6, color: shade("#e2e8f0"), fontSize: 13, fontWeight: "700" }}>{who}</Text> : null}
    <View testID="patient-strip" style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: shade("#1e2d40") }}>
      {allergyText ? <Text testID="patient-strip-allergy" numberOfLines={1} style={{ flexShrink: 1, color: shade("#f87171"), fontSize: 12, fontWeight: "800" }}>{allergyText}</Text> : null}
      {facts ? <Text numberOfLines={1} style={{ flexShrink: 0, marginLeft: allergyText ? "auto" : 0, color: shade("#94a3b8"), fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{facts}</Text> : null}
    </View>
  </>)
}
