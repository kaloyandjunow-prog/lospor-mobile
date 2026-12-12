import React from "react"
import { Text, View } from "react-native"
import { casePresenceLabel } from "@lospor/core/case-presence"
import { caseActivityText } from "@lospor/core/case-activity"
import { colors, withAlpha } from "@/theme/colors"
import { usePreferences } from "@/lib/preferences-context"
import { useCaseActivityStore } from "@/lib/case-activity-store"
import { useCaseActivity, useCaseActivitySectionLabel } from "@/lib/use-case-activity"
import { ActivityChip } from "@/components/activity/ActivityChip"

/**
 * "Case open by: ..." above a case while more than one screen is on it (10.8.0). Not a lock: only a notice.
 * While the hospital has editing cues on (10.15.0) it names each other person, in their colour, and where in
 * the case they are.
 */
export function CasePresenceBanner({ caseId, enabled = true }: { caseId: string; enabled?: boolean }) {
  const { language } = usePreferences()
  const lang = language === "bg" ? "bg" : "en"
  const { presence } = useCaseActivityStore(caseId, enabled)
  const activity = useCaseActivity(enabled ? caseId : null)
  const sectionLabel = useCaseActivitySectionLabel()

  if (activity.enabled) {
    if (activity.others.length === 0) return null
    return (
      <View testID="case-presence" accessibilityRole="alert" style={{ marginHorizontal: 16, marginVertical: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: withAlpha(colors.primary, "55"), backgroundColor: withAlpha(colors.primary, "18"), flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 6 }}>
        <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "700" }}>{`${caseActivityText(lang).inCaseNow}:`}</Text>
        {activity.others.map(person => (
          <View key={person.userId} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ActivityChip name={person.name} colour={activity.colourOf(person.userId)} testID={`case-presence-person-${person.userId}`} />
            {person.section ? <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "600" }}>{`— ${sectionLabel(person.section)}`}</Text> : null}
          </View>
        ))}
      </View>
    )
  }

  const label = casePresenceLabel(presence, lang)
  if (!label) return null
  return (
    <View testID="case-presence" accessibilityRole="alert" style={{ marginHorizontal: 16, marginVertical: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: withAlpha(colors.primary, "55"), backgroundColor: withAlpha(colors.primary, "18") }}>
      <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "700" }}>{label}</Text>
    </View>
  )
}
